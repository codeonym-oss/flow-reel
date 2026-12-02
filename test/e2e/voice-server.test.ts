// The voice server's image (GH-197): a run starts it through the engine, it speaks the same clip for the same request in
// fresh containers and in one that has spoken before, and it fails clearly without its model.
import { execFile, execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { afterAll, beforeAll, expect, it } from "vitest";
import { detectEngine } from "../../src/host/engine.ts";
import { startVoiceServer, stopVoiceServer, voiceServerStatus } from "../../src/host/voice-server.ts";
import { prepareImage } from "./image.ts";

const OUT = resolve("test/e2e/out/voice-server");
const { version } = JSON.parse(readFileSync("package.json", "utf8"));
let image: string;
const engine = () => detectEngine();

beforeAll(async () => {
  mkdirSync(OUT, { recursive: true });
  image = prepareImage("voice");
  await stopVoiceServer(engine());
}, 900_000);
afterAll(() => stopVoiceServer(engine()), 60_000);

const TEXTS = ["Open the settings.", "Scroll down and save.", "Open the settings."];

/** Asks the server for each text, and keeps each clip under `run`. */
async function ask(url: string, run: string, speaker: string, language: string): Promise<string[]> {
  const dir = join(OUT, run);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const hashes: string[] = [];
  for (const [index, input] of TEXTS.entries()) {
    const response = await fetch(`${url}/audio/speech`, { method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ model: "qwen3-tts-0.6b", input, voice: speaker, language, seed: 0, response_format: "wav" }) });
    expect(response.status).toBe(200);
    const audio = Buffer.from(await response.arrayBuffer());
    const file = join(dir, `${index.toString().padStart(3, "0")}.wav`);
    writeFileSync(file, audio);
    const { streams: [stream] } = JSON.parse(execFileSync("ffprobe", ["-v", "error", "-show_streams", "-of", "json", file], { encoding: "utf8" }));
    expect(stream).toMatchObject({ codec_name: "pcm_s16le", channels: 1 });
    expect(Number(stream.duration)).toBeGreaterThan(0);
    hashes.push(createHash("sha256").update(audio).digest("hex"));
  }
  return hashes;
}

it("speaks the same clips in a fresh server, and another voice for another speaker and language", async () => {
  const said: string[] = [];
  const url = await startVoiceServer(engine(), version, (m) => said.push(m));
  expect(said.at(-1)).toMatch(/starting the voice server/);
  expect(url).toMatch(/^http:\/\/127\.0\.0\.1:\d+\/v1$/);
  const a = await ask(url, "a", "Ryan", "english");
  expect(a[0]).toBe(a[2]);
  const c = await ask(url, "c", "Aiden", "french");
  expect(c[0]).not.toBe(a[0]);
  // A second start uses the server that runs.
  expect(await startVoiceServer(engine(), version, () => {})).toBe(url);

  expect(await stopVoiceServer(engine())).toBe(true);
  expect(await voiceServerStatus(engine())).toEqual({ running: false });
  const b = await ask(await startVoiceServer(engine(), version, () => {}), "b", "Ryan", "english");
  expect(b).toEqual(a);
}, 1_800_000);

it("answers 422, which isn't asked again, for speech it can't make", async () => {
  const url = await startVoiceServer(engine(), version, () => {});
  const response = await fetch(`${url}/audio/speech`, { method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ model: "qwen3-tts-0.6b", input: "Hello.", voice: "Nobody", language: "english" }) });
  expect(response.status).toBe(422);
  expect((await response.json()).error.message).toMatch(/^Qwen TTS: /);
}, 300_000);

it("fails clearly when the model is missing, with no network fallback", async () => {
  const empty = join(OUT, "missing-model");
  mkdirSync(empty, { recursive: true });
  await expect(promisify(execFile)("docker", ["run", "--rm", "--init", "--network", "none",
    "-v", `${empty}:/opt/flow-reel/voice-model:ro`, image], { timeout: 120_000 }))
    .rejects.toMatchObject({ code: 1, stderr: expect.stringContaining("Qwen TTS:") });
}, 180_000);
