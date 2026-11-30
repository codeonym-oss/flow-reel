"""Build-time only: fetch immutable model assets and verify their published hashes."""
import hashlib
import json
import time
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import urlopen

from huggingface_hub import hf_hub_download
from huggingface_hub.errors import HfHubHTTPError

ROOT = Path("/opt/flow-reel/voice-model")
# A busy Hub answers 429 or 5xx: wait as it asks (Retry-After), else 15 s, 30 s, 60 s..., for at most ten minutes.
PATIENCE_S = 600


def fetch(get):
    waited = 0
    delay = 15
    while True:
        try:
            return get()
        except (HfHubHTTPError, HTTPError) as error:
            response = getattr(error, "response", None)
            status = response.status_code if response is not None else getattr(error, "code", None)
            headers = response.headers if response is not None else getattr(error, "headers", None) or {}
            if status != 429 and not (status and 500 <= status < 600):
                raise
            asked = headers.get("Retry-After", "")
            wait = int(asked) if asked.isdigit() else delay
            if waited + wait > PATIENCE_S:
                raise
            print(f"Hugging Face answered {status}; trying again in {wait} s", flush=True)
            time.sleep(wait)
            waited += wait
            if not asked.isdigit():
                delay = min(delay * 2, 120)


manifest = json.loads(Path(__file__).with_name("assets.json").read_text())
for asset in manifest["files"]:
    path = Path(fetch(lambda: hf_hub_download(manifest["repository"], asset["file"], revision=manifest["revision"], local_dir=ROOT)))
    digest = hashlib.sha256() if asset["algorithm"] == "sha256" else hashlib.sha1()
    if asset["algorithm"] == "git-blob-sha1":
        digest.update(f"blob {asset['size']}\0".encode())
    with path.open("rb") as stream:
        while chunk := stream.read(1024 * 1024):
            digest.update(chunk)
    if path.stat().st_size != asset["size"] or digest.hexdigest() != asset["hash"]:
        raise RuntimeError(f"model asset verification failed: {asset['file']}")

# The checkpoint is Apache-2.0; retain its model card and the upstream runtime licence.
for filename, url in {
    "MODEL_CARD.md": f"https://huggingface.co/{manifest['repository']}/resolve/{manifest['revision']}/README.md",
    "LICENSE": "https://raw.githubusercontent.com/QwenLM/Qwen3-TTS/022e286b98fbec7e1e916cb940cdf532cd9f488e/LICENSE",
}.items():
    def read(url=url):
        with urlopen(url) as response:
            return response.read()
    (ROOT / filename).write_bytes(fetch(read))
