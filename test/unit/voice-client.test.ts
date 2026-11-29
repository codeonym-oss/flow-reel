// Cloud voices (GH-49) against a local server that answers like each provider: the request each one sends, the answer
// the run saves (GH-196), retries, and errors that name the key's variable but never the key. Turning answers into clips
// happens in the composer image and is checked by the e2e tests.
import { type IncomingMessage, type ServerResponse, createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, afterEach, beforeAll, expect, it } from "vitest";
import { type ClientOptions, type SpeechJob, voiceClient } from "../../src/host/voice-client.ts";
import type { SpokenAudio } from "../../src/composer/schema/spoken.ts";
import { resolveSettings } from "../../src/settings.ts";

const KEY = "sk-test-not-a-real-key-0123456789";
const pcm = (ms: number, rate = 24000) => {
  const samples = Math.round((rate * ms) / 1000);
  const buffer = Buffer.alloc(samples * 2);
  for (let i = 0; i < samples; i++) buffer.writeInt16LE(Math.round(8000 * Math.sin((2 * Math.PI * 440 * i) / rate)), i * 2);
  return buffer;
};
const wav = (ms: number, rate = 22050) => {
  const data = pcm(ms, rate);
  const header = Buffer.alloc(44);
  header.write("RIFF", 0); header.writeUInt32LE(36 + data.length, 4); header.write("WAVEfmt ", 8);
  header.writeUInt32LE(16, 16); header.writeUInt16LE(1, 20); header.writeUInt16LE(1, 22); header.writeUInt32LE(rate, 24);
  header.writeUInt32LE(rate * 2, 28); header.writeUInt16LE(2, 32); header.writeUInt16LE(16, 34);
  header.write("data", 36); header.writeUInt32LE(data.length, 40);
  return Buffer.concat([header, data]);
};

interface Seen { method: string; url: string; headers: IncomingMessage["headers"]; body: Record<string, unknown> }
let seen: Seen[] = [];
let answer: (seen: Seen, res: ServerResponse) => void = () => {};
const server = createServer((req, res) => {
  let text = "";
  req.on("data", (chunk) => { text += chunk; });
  req.on("end", () => {
    const request = { method: req.method!, url: req.url!, headers: req.headers, body: JSON.parse(text || "{}") };
    seen.push(request);
    answer(request, res);
  });
});
let base = "";
beforeAll(async () => {
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1`;
});
afterAll(() => new Promise<void>((resolve) => server.close(() => resolve())));
afterEach(() => { seen = []; });

/** The settings for `adapter` pointed at the local server, with the key in the environment. */
const voiceFor = (adapter: string, extra: Record<string, string> = {}, options: ClientOptions = {}) => {
  const voice = resolveSettings({ voice: { adapter, baseUrl: base, ...extra } }).voice!;
  return voiceClient(voice, { env: { [voice.apiKeyEnv ?? "NONE"]: KEY }, backoffMs: 1, ...options });
};
/** What each comment's answer was, by step. */
async function speak(voice: ReturnType<typeof voiceClient>, jobs: SpeechJob[]): Promise<Map<number, SpokenAudio>> {
  const answers = new Map<number, SpokenAudio>();
  await voice.speak(jobs, (job, audio) => answers.set(job.index, audio));
  return answers;
}
const hi = (index = 0, text = "Hi."): SpeechJob[] => [{ index, text }];

it.each([
  ["openai", "/v1/audio/speech", { authorization: `Bearer ${KEY}` },
    { model: "gpt-4o-mini-tts", input: "Hello there.", voice: "coral", response_format: "pcm" }, () => pcm(500)],
  ["openrouter", "/v1/audio/speech", { authorization: `Bearer ${KEY}` },
    { model: "google/gemini-3.8-flash-tts", voice: "Kore", response_format: "pcm" }, () => pcm(500)],
  ["together", "/v1/audio/speech", { authorization: `Bearer ${KEY}` },
    { model: "canopylabs/orpheus-3b-0.1-ft", voice: "tara", response_format: "wav" }, () => wav(500)],
  ["groq", "/v1/audio/speech", { authorization: `Bearer ${KEY}` },
    { model: "canopylabs/orpheus-v1-english", voice: "troy", response_format: "wav" }, () => wav(500)],
  ["elevenlabs", "/v1/text-to-speech/JBFqnCBsd6RMkjVDRZzb?output_format=pcm_24000", { "xi-api-key": KEY },
    { text: "Hello there.", model_id: "eleven_multilingual_v2" }, () => pcm(500)],
  ["gemini", "/v1/models/gemini-3.8-flash-tts:generateContent", { "x-goog-api-key": KEY },
    { generationConfig: { responseModalities: ["AUDIO"],
      speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: "Kore" } } } } },
    () => Buffer.from(JSON.stringify({ candidates: [{ content: { parts: [{ inlineData: { mimeType: "audio/wav",
      data: wav(500).toString("base64") } }] } }] }))],
] as const)("%s: sends the provider's request and keeps its audio", async (adapter, path, headers, body, reply) => {
  answer = (_, res) => res.end(reply());
  const answers = await speak(voiceFor(adapter), hi(0, "Hello there."));
  expect(seen).toHaveLength(1);
  expect(seen[0]).toMatchObject({ method: "POST", url: path, headers, body });
  const raw = adapter === "openai" || adapter === "openrouter" || adapter === "elevenlabs";
  expect(answers.get(0)).toEqual(raw ? { bytes: pcm(500), pcmRate: 24000 } : { bytes: wav(500) });
});

it("reads Gemini's raw L16 audio at the rate its MIME type gives", async () => {
  answer = (_, res) => res.end(JSON.stringify({ candidates: [{ content: { parts: [{ inlineData: {
    mimeType: "audio/L16;codec=pcm;rate=16000", data: pcm(800, 16000).toString("base64") } }] } }] }));
  expect((await speak(voiceFor("gemini"), hi())).get(0)).toEqual({ bytes: pcm(800, 16000), pcmRate: 16000 });
});

it("records the provider and model, so changing either voices the comments again (the reel cache's key)", () => {
  expect(voiceFor("openai", { model: "tts-1", speaker: "nova" }).voice)
    .toEqual({ adapter: "openai:tts-1", voice: "nova", seed: 0, language: "auto" });
});

it("passes a language only to providers that take one", async () => {
  answer = (_, res) => res.end(wav(200));
  await speak(voiceFor("together", { language: "fr" }), hi(0, "Bonjour."));
  answer = (_, res) => res.end(pcm(200));
  await speak(voiceFor("openai", { language: "fr" }), hi(0, "Bonjour."));
  expect(seen.map((s) => s.body.language)).toEqual(["fr", undefined]);
});

it("sends no key to an OpenAI-compatible server that needs none", async () => {
  answer = (_, res) => res.end(wav(200));
  const voice = resolveSettings({ voice: { adapter: "openai-compatible", baseUrl: `${base}/`, model: "kokoro" } }).voice!;
  await speak(voiceClient(voice, { env: {} }), hi());
  expect(seen[0].url).toBe("/v1/audio/speech");
  expect(seen[0].headers.authorization).toBeUndefined();
});

it("retries rate limits and server errors, then voices the comment", async () => {
  let calls = 0;
  answer = (_, res) => {
    calls++;
    if (calls === 1) { res.statusCode = 429; res.setHeader("retry-after", "0"); return res.end("slow down"); }
    if (calls === 2) { res.statusCode = 503; return res.end("busy"); }
    res.end(pcm(200));
  };
  expect((await speak(voiceFor("openai"), hi())).get(0)).toEqual({ bytes: pcm(200), pcmRate: 24000 });
  expect(calls).toBe(3);
});

it("names the key's variable on a rejected key, never the key", async () => {
  answer = (_, res) => { res.statusCode = 401; res.end('{"error":{"message":"Incorrect API key provided"}}'); };
  const error = await speak(voiceFor("openai"), hi(3)).catch((e: Error) => e);
  expect((error as Error).message).toBe('voice openai answered HTTP 401 for step 4 (check the key in OPENAI_API_KEY): ' +
    '{"error":{"message":"Incorrect API key provided"}}');
  expect((error as Error).message).not.toContain(KEY);
  expect(seen).toHaveLength(1);
});

it("says when an answer has no audio", async () => {
  answer = (_, res) => res.end(JSON.stringify({ candidates: [] }));
  await expect(speak(voiceFor("gemini"), hi(1))).rejects.toThrow(/^voice gemini, step 2: the response has no audio$/);
});

it("voices a few comments at a time", async () => {
  let open = 0; let most = 0;
  answer = (_, res) => {
    open++; most = Math.max(most, open);
    setTimeout(() => { open--; res.end(pcm(100)); }, 30);
  };
  const jobs = Array.from({ length: 10 }, (_, index) => ({ index, text: `Line ${index}.` }));
  expect((await speak(voiceFor("openai"), jobs)).size).toBe(10);
  expect(seen).toHaveLength(10);
  expect(most).toBe(4);
});
