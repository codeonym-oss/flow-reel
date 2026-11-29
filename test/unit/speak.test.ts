// The voice phase's first part (GH-196): the run's process asks a cloud voice for each comment no clip of the reel before
// covers and no saved answer covers, keeps each answer in the run's `spoken/` folder, and writes no key anywhere.
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, afterEach, beforeAll, expect, it } from "vitest";
import { sha256 } from "../../src/composer/clips.ts";
import type { CueSheet } from "../../src/composer/schema/cues.ts";
import { speak, spokenDir } from "../../src/host/speak.ts";
import { resolveSettings } from "../../src/settings.ts";

const KEY = "sk-test-not-a-real-key-0123456789";
const asked: string[] = [];
const bodies: Record<string, unknown>[] = [];
let inFlight = 0;
let mostInFlight = 0;
const server = createServer((req, res) => {
  let text = "";
  inFlight++;
  mostInFlight = Math.max(mostInFlight, inFlight);
  req.on("data", (chunk) => { text += chunk; });
  req.on("end", () => setTimeout(() => {
    inFlight--;
    bodies.push(JSON.parse(text));
    asked.push(JSON.parse(text).input);
    res.end(Buffer.from(`audio of ${JSON.parse(text).input}`));
  }, 5));
});
let base = "";
beforeAll(async () => {
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1`;
});
afterAll(() => new Promise<void>((resolve) => server.close(() => resolve())));

const dirs: string[] = [];
afterEach(() => { asked.length = 0; bodies.length = 0; mostInFlight = 0; dirs.splice(0).forEach((dir) => rmSync(dir, { recursive: true, force: true })); });

const step = (index: number, comment?: string) => ({ index, ...(comment ? { comment } : {}), startMs: index * 1000, actionEndMs: index * 1000 + 500, endMs: index * 1000 + 900 });
/** A run whose record result has these steps. */
function run(steps: CueSheet["steps"]): string {
  const dir = mkdtempSync(join(tmpdir(), "flow-reel-speak-"));
  dirs.push(dir);
  const cues: CueSheet = { version: 1, script: { file: "a.reel.ts", sha256: "b".repeat(64) }, integration: "playwright",
    platform: "linux/amd64", viewport: [960, 540], fps: 30, autoZoom: true, capture: { file: "capture.mp4", frames: 90, cutMs: 0 },
    steps, events: [] };
  mkdirSync(join(dir, "record"));
  writeFileSync(join(dir, "record/cues.json"), JSON.stringify(cues));
  return dir;
}
const { voice: settings } = resolveSettings({ voice: { adapter: "openai", speaker: "nova" } });
const voice = () => ({ ...settings, baseUrl: base });
const options = { env: { OPENAI_API_KEY: KEY }, backoffMs: 1 };

it("asks for each comment, keeps each answer, and asks nothing the second time", async () => {
  const dir = run([step(0, "Open  the list."), step(1), step(2, "Save it.")]);
  await speak(dir, voice(), options);
  expect(asked.sort()).toEqual(["Open the list.", "Save it."]);
  expect(readdirSync(spokenDir(dir)).sort()).toEqual(["000.audio", "000.json", "002.audio", "002.json"]);
  expect(readFileSync(join(spokenDir(dir), "000.audio"), "utf8")).toBe("audio of Open the list.");
  expect(JSON.parse(readFileSync(join(spokenDir(dir), "002.json"), "utf8"))).toEqual({ version: 1, text: "Save it.",
    voice: { adapter: "openai:gpt-4o-mini-tts", voice: "nova", seed: 0, language: "auto" }, pcmRate: 24000 });
  for (const file of readdirSync(spokenDir(dir))) expect(readFileSync(join(spokenDir(dir), file), "utf8")).not.toContain(KEY);

  asked.length = 0;
  await speak(dir, voice(), options);
  expect(asked).toEqual([]);
  // An answer whose audio is gone, or that another voice spoke, is asked for again.
  rmSync(join(spokenDir(dir), "000.json"));
  await speak(dir, { ...voice(), speaker: "coral" }, options);
  expect(asked.sort()).toEqual(["Open the list.", "Save it."]);
});

it("asks nothing for a comment the reel before voiced the same way", async () => {
  const dir = run([step(0, "Open the list."), step(1, "Save it.")]);
  const clip = Buffer.from("clip");
  mkdirSync(join(dir, "previous/audio"), { recursive: true });
  writeFileSync(join(dir, "previous/audio/000.wav"), clip);
  writeFileSync(join(dir, "previous/transcript.json"), JSON.stringify({ version: 2, script: "a.reel.ts",
    video: { file: "video.mp4", width: 960, height: 540, fps: 30, durationMs: 2000 },
    voice: { adapter: "openai:gpt-4o-mini-tts", voice: "nova", seed: 0, language: "auto" },
    steps: [{ ...step(0, "Open the list."), audio: { file: "audio/000.wav", durationMs: 700, sha256: sha256(clip) } }] }));
  await speak(dir, voice(), options);
  expect(asked).toEqual(["Save it."]);
});

it("asks the local voice at its server, one comment at a time, starting it only when a comment needs it", async () => {
  const { voice: local } = resolveSettings({ voice: { adapter: "qwen3-tts-0.6b", speaker: "Aiden", language: "french" } });
  let started = 0;
  const localServer = async () => { started++; return base; };
  const dir = run([step(0, "Ouvre la liste."), step(1, "Enregistre."), step(2, "Ferme.")]);
  await speak(dir, local, { localServer });
  expect(started).toBe(1);
  expect(mostInFlight).toBe(1);
  expect(bodies[0]).toEqual({ model: "qwen3-tts-0.6b", input: "Ouvre la liste.", voice: "Aiden", response_format: "wav",
    language: "french", seed: 0 });
  // The transcript names it as 0.7's image did, so the clips of reels composed then are reused.
  expect(JSON.parse(readFileSync(join(spokenDir(dir), "000.json"), "utf8")).voice)
    .toEqual({ adapter: "qwen3-tts-0.6b", voice: "Aiden", seed: 0, language: "french" });
  await speak(dir, local, { localServer });
  expect(started).toBe(1);
});
