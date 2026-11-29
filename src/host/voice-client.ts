// Asking a voice (GH-49; GH-112 decisions 001 and 002): one request per comment to its speech API, at a cloud provider or
// at the local voice's server. It runs in the run's process, which saves each answer; the composer container turns them
// into clips. The key is the saved one the settings name (GH-111 decision 004), and appears in no message, file or argument.
import type { Voice } from "../composer/ports.ts";
import type { SpokenAudio } from "../composer/schema/spoken.ts";
import { type VoiceSettings, voiceName } from "../settings.ts";

export interface Call { baseUrl: string; key?: string; model: string; speaker: string; language: string; text: string }
/** Builds one provider's HTTP request, and reads its response. */
interface Provider {
  request(call: Call): { url: string; headers: Record<string, string>; body: unknown };
  read(response: Response): Promise<SpokenAudio>;
}

/** A header carrying the key, or none when the server needs no key. */
const keyHeader = (name: string, value?: string): Record<string, string> => (value ? { [name]: value } : {});
const bearer = (key?: string) => keyHeader("authorization", key && `Bearer ${key}`);
const bytes = async (response: Response) => Buffer.from(await response.arrayBuffer());
/** A `rate=` in the content type, as some servers send for raw PCM. */
const rateOf = (type: string | null, fallback: number) => Number(/rate=(\d+)/.exec(type ?? "")?.[1] ?? fallback);

/** The OpenAI speech API, which OpenRouter, Together, Groq and many servers copy. */
const openaiStyle = (format: "pcm" | "wav", extra: (call: Call) => Record<string, unknown> = () => ({})): Provider => ({
  request: (call) => ({
    url: `${call.baseUrl}/audio/speech`,
    headers: bearer(call.key),
    body: { model: call.model, input: call.text, voice: call.speaker, response_format: format, ...extra(call) },
  }),
  // OpenAI's `pcm` is 24 kHz 16-bit mono.
  read: async (response) => ({ bytes: await bytes(response),
    ...(format === "pcm" ? { pcmRate: rateOf(response.headers.get("content-type"), 24000) } : {}) }),
});

const gemini: Provider = {
  request: (call) => ({
    url: `${call.baseUrl}/models/${encodeURIComponent(call.model)}:generateContent`,
    headers: keyHeader("x-goog-api-key", call.key),
    body: {
      contents: [{ role: "user", parts: [{ text: call.text }] }],
      generationConfig: { responseModalities: ["AUDIO"],
        speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: call.speaker } } } },
    },
  }),
  async read(response) {
    const json = await response.json() as {
      candidates?: { content?: { parts?: { inlineData?: { data?: string; mimeType?: string } }[] } }[];
    };
    const audio = json.candidates?.[0]?.content?.parts?.find((part) => part.inlineData?.data)?.inlineData;
    if (!audio?.data) throw new Error("the response has no audio");
    const raw = /L16|pcm/i.test(audio.mimeType ?? "");
    return { bytes: Buffer.from(audio.data, "base64"), ...(raw ? { pcmRate: rateOf(audio.mimeType ?? null, 24000) } : {}) };
  },
};

const elevenlabs: Provider = {
  request: (call) => ({
    url: `${call.baseUrl}/text-to-speech/${encodeURIComponent(call.speaker)}?output_format=pcm_24000`,
    headers: keyHeader("xi-api-key", call.key),
    body: { text: call.text, model_id: call.model, ...(call.language === "auto" ? {} : { language_code: call.language }) },
  }),
  read: async (response) => ({ bytes: await bytes(response), pcmRate: 24000 }),
};

export const PROVIDERS: Record<string, Provider> = {
  openai: openaiStyle("pcm"),
  openrouter: openaiStyle("pcm"),
  together: openaiStyle("wav", (call) => (call.language === "auto" ? {} : { language: call.language })),
  groq: openaiStyle("wav"),
  "openai-compatible": openaiStyle("wav"),
  gemini,
  elevenlabs,
  // The local voice's server (docker/voice/server.py): OpenAI's API, with the language and the seed.
  "qwen3-tts-0.6b": openaiStyle("wav", (call) => ({ language: call.language, seed: 0 })),
};

export interface ClientOptions {
  /** The voice's key, read from the store by `voiceKey`. */
  key?: string;
  fetch?: typeof fetch;
  /** Requests in flight at once. */
  concurrency?: number;
  /** Tries per comment, for rate limits, server errors and dropped connections. */
  attempts?: number;
  /** Milliseconds before the first retry; it doubles each time. */
  backoffMs?: number;
  timeoutMs?: number;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** A comment to speak, by its step. */
export interface SpeechJob { index: number; text: string }

export interface VoiceClient {
  /** How the transcript names this voice. */
  voice: Voice["voice"];
  /** Asks for each comment, and gives each answer to `save` as it comes. */
  speak(jobs: readonly SpeechJob[], save: (job: SpeechJob, audio: SpokenAudio) => void): Promise<void>;
}

export function voiceClient(settings: VoiceSettings, options: ClientOptions = {}): VoiceClient {
  const { adapter, speaker, language, model, baseUrl } = settings;
  const provider = PROVIDERS[adapter];
  if (!provider || !model || !baseUrl) throw new Error(`voice ${adapter} has no speech API with a model and a server`);
  const { key, fetch: send = fetch, concurrency = 4, attempts = 4, backoffMs = 1000, timeoutMs = 120_000 } = options;
  const name = `voice ${adapter}`;

  async function ask(job: SpeechJob): Promise<SpokenAudio> {
    const { url, headers, body } = provider.request({ baseUrl: baseUrl!.replace(/\/+$/, ""), key, model: model!, speaker,
      language, text: job.text });
    for (let attempt = 1; ; attempt++) {
      let response: Response;
      try {
        response = await send(url, { method: "POST", headers: { "content-type": "application/json", ...headers },
          body: JSON.stringify(body), signal: AbortSignal.timeout(timeoutMs) });
      } catch (error) {
        if (attempt < attempts) { await sleep(backoffMs * 2 ** (attempt - 1)); continue; }
        throw new Error(`${name} could not be reached at ${baseUrl}: ${(error as Error).message}`, { cause: error });
      }
      if (response.ok) {
        try { return await provider.read(response); }
        catch (error) { throw new Error(`${name}, step ${job.index + 1}: ${(error as Error).message}`, { cause: error }); }
      }
      const detail = (await response.text().catch(() => "")).replace(/\s+/g, " ").trim().slice(0, 300);
      if ((response.status === 429 || response.status >= 500) && attempt < attempts) {
        const retryAfter = Number(response.headers.get("retry-after"));
        await sleep(Number.isFinite(retryAfter) && retryAfter > 0 ? Math.min(retryAfter, 30) * 1000 : backoffMs * 2 ** (attempt - 1));
        continue;
      }
      const hint = response.status === 401 || response.status === 403
        ? ` (check the key${settings.key ? ` ${settings.key.name}, saved with \`flow-reel key set\`` : ": this voice sends none"})` : "";
      throw new Error(`${name} answered HTTP ${response.status} for step ${job.index + 1}${hint}: ${detail}`);
    }
  }

  return {
    voice: voiceName(settings),
    async speak(jobs, save) {
      const queue = [...jobs];
      const worker = async () => {
        // A failure empties the queue, so the other workers stop after their current request.
        try { for (let job = queue.shift(); job; job = queue.shift()) save(job, await ask(job)); }
        catch (error) { queue.length = 0; throw error; }
      };
      await Promise.all(Array.from({ length: Math.min(concurrency, jobs.length) }, worker));
    },
  };
}
