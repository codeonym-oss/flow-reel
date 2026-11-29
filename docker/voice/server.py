"""The voice server (GH-112 decision 002): Qwen3-TTS loaded once, answering OpenAI's speech API on one port.

POST /v1/audio/speech takes `input`, `voice` (the speaker), `language` and `seed`, and answers a 16-bit WAV. Requests are
served one at a time, with fixed CPU generation and the seed reset for each, so the same request gives the same clip.
GET /health answers once the model is loaded. The server exits after IDLE_SECONDS without a request.
"""
import contextlib
import io
import json
import os
import random
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler, HTTPServer

PORT = 8000
MAX_TOKENS = 1024
IDLE_SECONDS = 30 * 60
MODEL = "/opt/flow-reel/voice-model"


def load():
    # Upstream prints optional-dependency notices to stdout; keep them with the diagnostics.
    with contextlib.redirect_stdout(sys.stderr):
        import torch
        from qwen_tts import Qwen3TTSModel

        torch.set_num_threads(4)
        torch.set_num_interop_threads(1)
        torch.use_deterministic_algorithms(True)
        model = Qwen3TTSModel.from_pretrained(
            MODEL, device_map="cpu", dtype=torch.float32, attn_implementation="eager", local_files_only=True,
        )
        model.model.eval()
        # The pinned official wrapper discards codec counts before returning WAVs.
        # Check those counts at its generation boundary to reject token-limit truncation.
        generate = model.model.generate

        def checked_generate(**kwargs):
            codes, hidden = generate(**kwargs)
            if any(len(code) >= MAX_TOKENS - 1 for code in codes):
                raise ValueError("speech reached its generation limit; shorten this step's narration")
            return codes, hidden

        model.model.generate = checked_generate
        return model


def speak(model, text, speaker, language, seed):
    import numpy as np
    import soundfile as sf
    import torch

    with contextlib.redirect_stdout(sys.stderr):
        random.seed(seed)
        np.random.seed(seed)
        torch.manual_seed(seed)
        wavs, rate = model.generate_custom_voice(
            text=text, speaker=speaker, language=language, non_streaming_mode=True,
            do_sample=True, top_k=50, top_p=1.0, temperature=0.9, repetition_penalty=1.05,
            subtalker_dosample=True, subtalker_top_k=50, subtalker_top_p=1.0,
            subtalker_temperature=0.9, max_new_tokens=MAX_TOKENS,
        )
    if not len(wavs[0]) or not np.isfinite(wavs[0]).all():
        raise ValueError("speech was empty or invalid")
    out = io.BytesIO()
    sf.write(out, wavs[0], rate, format="WAV", subtype="PCM_16")
    return out.getvalue()


class Handler(BaseHTTPRequestHandler):
    model = None
    last = time.monotonic()

    def answer(self, status, body, kind="application/json"):
        self.send_response(status)
        self.send_header("content-type", kind)
        self.send_header("content-length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def error(self, status, message):
        self.answer(status, json.dumps({"error": {"message": message}}).encode())

    def do_GET(self):
        if self.path == "/health":
            self.answer(200, b'{"ok":true}')
        else:
            self.error(404, "not found")

    def do_POST(self):
        Handler.last = time.monotonic()
        if self.path != "/v1/audio/speech":
            return self.error(404, "not found")
        try:
            request = json.loads(self.rfile.read(int(self.headers.get("content-length", 0))))
            text, speaker, language = request["input"], request["voice"], request["language"]
            seed = int(request.get("seed", 0))
        except (ValueError, KeyError, TypeError) as error:
            return self.error(400, f"the request needs input, voice and language: {error}")
        started = time.monotonic()
        try:
            audio = speak(self.model, text, speaker, language, seed)
        except Exception as error:
            # The same request would fail the same way, so the client doesn't try again.
            return self.error(422, f"Qwen TTS: {error}")
        finally:
            Handler.last = time.monotonic()
        print(json.dumps({"seconds": round(time.monotonic() - started, 3), "characters": len(text)}), file=sys.stderr)
        self.answer(200, audio, "audio/wav")

    def log_message(self, format, *args):  # noqa: A002 (the base class names it)
        pass


def stop_when_idle():
    while True:
        time.sleep(30)
        if time.monotonic() - Handler.last > IDLE_SECONDS:
            print(f"no request for {IDLE_SECONDS // 60} minutes; stopping", file=sys.stderr)
            os._exit(0)


if __name__ == "__main__":
    try:
        Handler.model = load()
    except Exception as error:
        print(f"Qwen TTS: {error}", file=sys.stderr)
        sys.exit(1)
    Handler.last = time.monotonic()
    threading.Thread(target=stop_when_idle, daemon=True).start()
    print(f"ready on port {PORT}", file=sys.stderr, flush=True)
    HTTPServer(("0.0.0.0", PORT), Handler).serve_forever()
