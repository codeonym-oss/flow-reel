import assert from "node:assert/strict";
import { execFile, execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { validateTranscript } from "../src/composer/schema/transcript.ts";
import { validateEvents } from "../src/composer/schema/events.ts";
import { validateSync } from "../src/composer/schema/sync.ts";
import { FAKE_KEY, fakeVoice, startFixtureApp } from "../test/e2e/fixture-app.ts";

const spec = process.argv[2];
assert(spec, "provide a tested tarball path or flow-reel@version");
const dir = resolve(process.env.FLOW_REEL_CONSUMER_OUT ?? mkdtempSync(join(tmpdir(), "flow-reel-consumer-")));
mkdirSync(dir, { recursive: true });
const docker = execFileSync("which", ["docker"], { encoding: "utf8" }).trim();
// Fail loudly if the installed CLI tries its development fallback. Preserve actual run/pull behavior.
writeFileSync(join(dir, "docker"), `#!/bin/sh\nprintf '%s\\n' "$*" >> "$FLOW_REEL_CONSUMER_LOG"\n[ "$1" != build ] || exit 99\nexec '${docker}' "$@"\n`, { mode: 0o755 });
const app = await startFixtureApp();
const args = spec.startsWith("flow-reel@") ? ["--yes", spec] : ["--yes", "--package", resolve(spec), "flow-reel"];
const npm = { npm_config_cache: join(dir, "npm-cache"), npm_config_userconfig: "/dev/null" };

/** Composes in its own folder, checks the reel, and that only the images the voice needs were inspected, pulled or run. */
async function consume(target: "cloud" | "local", config?: object) {
  const out = join(dir, target);
  const reels = join(out, "reels");
  mkdirSync(reels, { recursive: true });
  const reel = join(reels, "out/demo.reel");
  const commands = join(out, "docker.log");
  writeFileSync(join(reels, "demo.reel.ts"), `import { script, Sounds } from "flow-reel";
export default script({ url: "http://localhost:${app.port}/", viewport: [960, 540] }, async ({ page, comment }) => {
  comment("Enter a name.");
  await page.getByRole("textbox", { name: "Name" }).fill("Ada");
  await page.getByRole("button", { name: "Save" }).comment("Save the changes.").sound(Sounds.feedback.SUCCESS).click();
});\n`);
  const env = { ...process.env, PATH: `${dir}:${process.env.PATH}`, ...npm, FLOW_REEL_CONSUMER_LOG: commands,
    FLOW_REEL_DATA_DIR: join(dir, "data"), DBUS_SESSION_BUS_ADDRESS: "unix:path=/nonexistent" };
  const run = (...command: string[]) => promisify(execFile)("npx", [...args, ...command], { cwd: out, timeout: 900_000, maxBuffer: 4 << 20, env });
  await run("init", "--title", `Consumer ${target}`);
  if (config) {
    const file = join(out, "flow-reel.json");
    writeFileSync(file, JSON.stringify({ ...JSON.parse(readFileSync(file, "utf8")), ...config }));
  }
  // A cloud voice's key is saved as a person would, from standard input (GH-111).
  const { voice } = (config ?? {}) as { voice?: { key?: { name: string; scope: string }; baseUrl?: string } };
  if (voice?.key && voice.baseUrl) {
    execFileSync("npx", [...args, "key", "set", voice.key.name, `--${voice.key.scope}`, "--server", voice.baseUrl, "--stdin"],
      { cwd: out, env, input: FAKE_KEY, stdio: ["pipe", "ignore", "inherit"] });
  }
  try {
    const result = await run("compose", "reels/demo.reel.ts");
    writeFileSync(join(out, "record.log"), result.stdout + result.stderr);
    assert.doesNotMatch(result.stderr, /building it locally/);
  } catch (error) {
    writeFileSync(join(out, "record.log"), (error as { stderr?: string }).stderr ?? String(error));
    throw error;
  }
  const log = readFileSync(commands, "utf8");
  assert.doesNotMatch(log, /^build /m);
  assert.match(log, /^run /m);
  const images = [...log.matchAll(/ghcr\.io\/codeonym-oss\/(flow-reel(?:-voice)?):(\S+)/g)];
  for (const [, , tag] of images) assert.match(tag, /^[\d.]+$/);
  // The local voice is its own server, started from the released image; a cloud voice needs only the composer
  // (GH-112 decision 004).
  const repositories = [...new Set(images.map(([, repository]) => repository))].sort();
  assert.deepEqual(repositories, target === "cloud" ? ["flow-reel"] : ["flow-reel", "flow-reel-voice"]);
  // The server's container is `flow-reel-voice`; the voice phase's own containers are `flow-reel-voice-<id>`.
  if (target === "cloud") assert.doesNotMatch(log, /codeonym-oss\/flow-reel-voice|\sflow-reel-voice(\s|$)/m);
  const transcript = JSON.parse(readFileSync(join(reel, "transcript.json"), "utf8"));
  assert.deepEqual(validateTranscript(transcript), []);
  assert.deepEqual(validateSync(transcript), []);
  assert.deepEqual(validateEvents(JSON.parse(readFileSync(join(reel, "events.json"), "utf8"))), []);
  assert.match(transcript.voice.adapter, target === "cloud" ? /^openai:/ : /^qwen3-tts-0\.6b$/);
  assert.equal(transcript.steps.length, 2);
  assert(transcript.steps.every((s: { audio?: unknown }) => s.audio));
  for (const file of ["captions.srt", "captions.vtt", "video.mp4"]) assert(readFileSync(join(reel, file)).length > 0);
  const probe = JSON.parse(execFileSync("ffprobe", ["-v", "error", "-show_streams", "-of", "json", join(reel, "video.mp4")], { encoding: "utf8" }));
  assert.deepEqual(probe.streams.map((s: { codec_type: string }) => s.codec_type), ["video", "audio"]);
  const verified = await promisify(execFile)("npx", [...args, "verify", reel], { cwd: out, env: { ...process.env, ...npm } });
  assert.match(verified.stdout, /^Reel matches its manifest/);
  console.log(`Consumer passed: ${spec}, ${[...new Set(images.map(([image]) => image))].join(", ")}; outputs ${out}`);
}

try {
  await consume("cloud", { voice: fakeVoice(app.port).voice });
  // A server another test left running would be used as is; this consume starts the released one.
  await promisify(execFile)("npx", [...args, "voice", "stop"], { cwd: dir, env: { ...process.env, ...npm } });
  await consume("local", { voice: { adapter: "qwen3-tts-0.6b" } });
} finally {
  app.close();
  await promisify(execFile)("npx", [...args, "voice", "stop"], { cwd: dir, env: { ...process.env, ...npm } }).catch(() => {});
}
