// A cloud voice through the whole composer (GH-49): the run's process asks the provider (here a server on this computer
// that answers like OpenAI) and keeps its answers, the composer container turns them into clips offline (GH-196), and a
// second compose reuses every clip.
import { mkdirSync, readFileSync, readdirSync } from "node:fs";
import { type Server, createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { join, resolve } from "node:path";
import { afterAll, beforeAll, expect, it } from "vitest";
import { runState } from "../../src/host/owner.ts";
import { FAKE_KEY, tone } from "./fixture-app.ts";
import { prepareImage } from "./image.ts";
import { compose, lastRun, makeProject, saveKey } from "./project.ts";

const OUT = resolve("test/e2e/out/cloud-voice");
const html = readFileSync(resolve("test/e2e/app/index.html"));
const KEY = FAKE_KEY;
let server: Server;
let port: number;
const requests: { auth?: string; body: { model: string; input: string; voice: string; response_format: string } }[] = [];
/** The tone as a 16 kHz WAV, as an OpenAI-compatible server may send. */
const wavTone = () => {
  const data = Buffer.alloc(16000 * 1.2 * 2);
  for (let i = 0; i < data.length / 2; i++) data.writeInt16LE(Math.round(6000 * Math.sin((2 * Math.PI * 440 * i) / 16000)), i * 2);
  const header = Buffer.alloc(44);
  header.write("RIFF", 0); header.writeUInt32LE(36 + data.length, 4); header.write("WAVEfmt ", 8);
  header.writeUInt32LE(16, 16); header.writeUInt16LE(1, 20); header.writeUInt16LE(1, 22); header.writeUInt32LE(16000, 24);
  header.writeUInt32LE(32000, 28); header.writeUInt16LE(2, 32); header.writeUInt16LE(16, 34);
  header.write("data", 36); header.writeUInt32LE(data.length, 40);
  return Buffer.concat([header, data]);
};

beforeAll(async () => {
  mkdirSync(OUT, { recursive: true });
  prepareImage("composer");
  server = createServer((req, res) => {
    if (req.method === "POST" && req.url === "/v1/audio/speech") {
      let text = "";
      req.on("data", (chunk) => { text += chunk; });
      req.on("end", () => {
        const body = JSON.parse(text);
        requests.push({ auth: req.headers.authorization, body });
        if (body.response_format === "wav") res.writeHead(200, { "content-type": "audio/wav" }).end(wavTone());
        else res.writeHead(200, { "content-type": "audio/pcm" }).end(tone());
      });
      return;
    }
    res.writeHead(200, { "content-type": "text/html" }).end(html);
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  port = (server.address() as AddressInfo).port;
}, 900_000);

afterAll(() => server?.close());

it("composes with a cloud voice's saved key, sends it to no other server, and reuses its clips on the next compose", async () => {
  const dir = join(OUT, "openai");
  const project = makeProject(dir, { "demo.reel.ts": `import { script } from "flow-reel";

export default script({ url: "http://localhost:${port}/", viewport: [960, 540] }, async ({ page, comment }) => {
  comment("Type a name.");
  await page.getByRole("textbox", { name: "Name" }).fill("Ada");
  await page.getByRole("button", { name: "Save" }).comment("Save it.").click();
});
` }, { voice: { adapter: "openai", speaker: "nova", baseUrl: `http://localhost:${port}/v1` } });
  // The voice names no key, so it sends the usual one, global (GH-111 decision 004).
  await expect(compose(project)).rejects.toMatchObject({ stderr: expect.stringContaining("voice openai needs the global key OPENAI_API_KEY: save it with `flow-reel key set OPENAI_API_KEY --global`") });
  saveKey(dir, "OPENAI_API_KEY", `http://localhost:${port + 1}`, "global");
  await expect(compose(project)).rejects.toMatchObject({ stderr: expect.stringContaining(`voice openai would send OPENAI_API_KEY to http://localhost:${port}, but that key is saved for http://localhost:${port + 1} only`) });
  saveKey(dir, "OPENAI_API_KEY", `http://localhost:${port}`, "global");
  expect(requests).toEqual([]);

  const first = await compose(project);
  expect(first.stderr).toContain("voiced 2 of 2 comments (0 reused)");
  // It says each step as it plays, and its journal holds the run (GH-116).
  expect(first.stderr).toMatch(/recording\n.*step 1: Type a name\.\n.*step 2: Save it\.\n.*voicing\n[^]*rendering\n[^]*composed/);
  expect(runState(lastRun(project))).toMatchObject({ state: "done", reel: { path: first.reel } });
  // Comments are voiced concurrently, so their requests arrive in either order.
  expect([...requests].sort((a, b) => a.body.input.localeCompare(b.body.input))).toEqual([
    { auth: `Bearer ${KEY}`, body: { model: "gpt-4o-mini-tts", input: "Save it.", voice: "nova", response_format: "pcm" } },
    { auth: `Bearer ${KEY}`, body: { model: "gpt-4o-mini-tts", input: "Type a name.", voice: "nova", response_format: "pcm" } },
  ]);
  const transcript = JSON.parse(readFileSync(join(first.reel, "transcript.json"), "utf8"));
  expect(transcript.voice).toEqual({ adapter: "openai:gpt-4o-mini-tts", voice: "nova", seed: 0, language: "auto" });
  for (const step of transcript.steps) expect(step.audio.durationMs).toBe(1200);
  for (const file of ["transcript.json", "manifest.json", "events.json"]) {
    expect(readFileSync(join(first.reel, file), "utf8")).not.toContain(KEY);
  }

  // The run kept the answers, and no file of the run holds the key: no container got it.
  const run = lastRun(project);
  expect(readdirSync(join(run, "spoken")).sort()).toEqual(["000.audio", "000.json", "001.audio", "001.json"]);
  for (const file of readdirSync(run, { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile())) {
    expect(readFileSync(join(file.parentPath, file.name)).includes(KEY)).toBe(false);
  }

  const second = await compose(project);
  expect(second.stderr).toContain("voiced 0 of 2 comments (2 reused)");
  expect(requests).toHaveLength(2);
}, 900_000);

it("composes with an OpenAI-compatible server on localhost that needs no key and answers WAV", async () => {
  requests.length = 0;
  const project = makeProject(join(OUT, "compatible"), { "demo.reel.ts": `import { script } from "flow-reel";

export default script({ url: "http://localhost:${port}/", viewport: [960, 540] }, async ({ page, comment }) => {
  comment("Type a name.");
  await page.getByRole("textbox", { name: "Name" }).fill("Ada");
});
` }, { voice: { adapter: "openai-compatible", model: "local-tts", baseUrl: `http://localhost:${port}/v1` } });

  const { stderr, reel } = await compose(project);
  expect(stderr).toContain("voiced 1 of 1 comments (0 reused)");
  expect(requests).toEqual([{ body: { model: "local-tts", input: "Type a name.", voice: "alloy", response_format: "wav" } }]);
  const transcript = JSON.parse(readFileSync(join(reel, "transcript.json"), "utf8"));
  expect(transcript.steps[0].audio.durationMs).toBe(1200);
}, 900_000);
