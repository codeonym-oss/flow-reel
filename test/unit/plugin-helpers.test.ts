// The plugin's helpers at their process and filesystem boundaries (GH-6 decision 009): fake engines on PATH, a local
// HTTP server and a small real reel. Neither helper installs, pulls, builds or starts anything.
import { execFile, execFileSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { type Server, createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hashFiles, listReelFiles } from "../../src/reel.ts";

const root = resolve(import.meta.dirname, "../..");
const preflight = join(root, "plugin/scripts/preflight.mjs");
const stills = join(root, "plugin/scripts/stills.mjs");
const work = mkdtempSync(join(tmpdir(), "flow reel helpers "));
afterAll(() => rmSync(work, { recursive: true, force: true }));
/** The oldest runtime the plugin supports. */
const supported = /^\*\*Supported runtime:\*\* `>=([\d.]+)`$/m.exec(readFileSync(join(root, "plugin/references/language.md"), "utf8"))![1];
/** A workspace's flow-reel.json. */
const workspace = (settings: object = {}) =>
  ({ version: 2, workspace: { id: "k3v9q2m7x5ta", slug: "shop", title: "Shop" }, scripts: ".", output: "out", ...settings });
/** A workspace with a script in it, and that script. */
function project(name: string): { dir: string; script: string } {
  const dir = join(work, name);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "demo.reel.ts"), "");
  writeFileSync(join(dir, "flow-reel.json"), JSON.stringify(workspace()));
  return { dir, script: join(dir, "demo.reel.ts") };
}

/**
 * A PATH holding node and, optionally, a fake `docker` that logs its arguments and answers as told. `image` is whether
 * every image is present, or the one that is.
 */
function fakePath(name: string, docker?: { version?: boolean; info?: boolean; image?: boolean | string }): { path: string; log: string } {
  const dir = join(work, name);
  mkdirSync(dir, { recursive: true });
  symlinkSync(process.execPath, join(dir, "node"));
  const log = join(dir, "docker.log");
  if (docker) {
    const code = (ok?: boolean) => (ok ? 0 : 1);
    writeFileSync(join(dir, "docker"), `#!/bin/sh
echo "$@" >> "${log}"
case "$1" in
  --version) echo "Docker version 28.0.0"; exit ${code(docker.version)};;
  info) exit ${code(docker.info)};;
  image) ${typeof docker.image === "string" ? `[ "$3" = "${docker.image}" ]; exit` : `exit ${code(docker.image)}`};;
  *) exit 3;;
esac
`);
    chmodSync(join(dir, "docker"), 0o755);
  }
  return { path: dir, log };
}

async function run(script: string, args: string[], path?: string, env: NodeJS.ProcessEnv = {}) {
  try {
    const { stdout, stderr } = await promisify(execFile)(process.execPath, [script, ...args],
      { encoding: "utf8", env: { ...process.env, ...(path ? { PATH: path } : {}), ...env } });
    return { status: 0, stdout, stderr };
  } catch (error) {
    const e = error as { code: number; stdout: string; stderr: string };
    return { status: e.code, stdout: e.stdout, stderr: e.stderr };
  }
}

interface Check { name: string; status: string; detail: string; fix?: string }
const checks = (stdout: string) => Object.fromEntries((JSON.parse(stdout).checks as Check[]).map((c) => [c.name, c]));

// Its fakes are shell scripts.
describe.skipIf(process.platform === "win32")("preflight.mjs", () => {
  let server: Server;
  let base: string;
  beforeAll(async () => {
    server = createServer((req, res) => {
      if (req.url === "/login-wall") { res.writeHead(302, { location: "/login" }); res.end(); return; }
      res.writeHead(req.url === "/missing" ? 404 : 200); res.end("ok");
    });
    await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });
  afterAll(() => server.close());

  it("passes with an answering engine, the image present, a supported runtime and an answering app", async () => {
    const fake = fakePath("all-good", { version: true, info: true, image: true });
    const result = await run(preflight, ["--url", `${base}/`, "--script", project("ready").script, "--version", supported, "--json"], fake.path);
    expect(result.status).toBe(0);
    const c = checks(result.stdout);
    expect([c.engine.status, c.runtime.status, c.image.status, c.url.status]).toEqual(["ok", "ok", "ok", "ok"]);
  });

  it("fails without an engine, and names an engine that is installed but not answering", async () => {
    const none = await run(preflight, ["--version", supported, "--json"], fakePath("no-engine").path);
    expect(none.status).toBe(1);
    expect(checks(none.stdout).engine.detail).toMatch(/neither Docker nor Podman/);
    const down = await run(preflight, ["--version", supported, "--json"], fakePath("engine-down", { version: true, info: false }).path);
    expect(down.status).toBe(1);
    expect(checks(down.stdout).engine).toMatchObject({ status: "fail", detail: "docker installed but not answering" });
  });

  it("notes each interrupt that needs a person, and not one that goes on by itself (GH-226)", async () => {
    const { script } = project("asks");
    const fake = fakePath("asks", { version: true, info: true, image: true });
    writeFileSync(script, ['await interrupt("Sign in", { until: page.getByText("Welcome") });',
      'await interrupt("Wait for the mail", { timeout: 5000, autoResolve: true });',
      'const code = await interrupt("The code", { input: "secret" });'].join("\n"));
    const asked = checks((await run(preflight, ["--script", script, "--version", supported, "--json"], fake.path)).stdout).interrupt;
    expect(asked).toMatchObject({ status: "note" });
    expect(asked.detail).toContain("line 1, 3");
    writeFileSync(script, 'await interrupt("Wait", { autoResolve: true });');
    expect(checks((await run(preflight, ["--script", script, "--version", supported, "--json"], fake.path)).stdout).interrupt).toBeUndefined();
  });

  it("reads interrupts in the script's code only, not in its comments, strings or regular expressions", async () => {
    const { script } = project("asks in code");
    const fake = fakePath("asks in code", { version: true, info: true, image: true });
    writeFileSync(script, [
      '// await interrupt("an old one")',
      'const note = "call interrupt( later";',
      'await interrupt("Has ) in it", { autoResolve: true });',
      "await page.getByText(/it's [)\"]/).click(); /* interrupt( */",
      'await interrupt(`code ${n} interrupt(`, { input: "secret", timeout: total / 2 });',
    ].join("\n"));
    const asked = checks((await run(preflight, ["--script", script, "--version", supported, "--json"], fake.path)).stdout).interrupt;
    expect(asked.detail).toContain("(line 5)");
  });

  it("reports a missing image with the pull command, and never pulls it", async () => {
    const fake = fakePath("no-image", { version: true, info: true, image: false });
    const result = await run(preflight, ["--script", project("no image").script, "--version", supported, "--json"], fake.path);
    expect(result.status).toBe(0);
    expect(checks(result.stdout).image).toMatchObject({ status: "note", fix: `docker pull ghcr.io/codeonym-oss/flow-reel:${supported}` });
    expect(readFileSync(fake.log, "utf8")).not.toMatch(/^(pull|build|run)/m);
  });

  it("names the composer image for every voice, and the voice server's for the local voice (GH-197)", async () => {
    const { dir, script } = project("images project");
    const fake = fakePath("images", { version: true, info: true, image: false });
    const images = async (adapter: string | undefined) => {
      writeFileSync(join(dir, "flow-reel.json"), JSON.stringify(workspace(adapter ? { voice: { adapter } } : {})));
      const result = await run(preflight, ["--script", script, "--version", supported, "--json"], fake.path);
      const found = checks(result.stdout);
      return [found.image?.fix, found["voice-image"]?.fix, found.voice.status];
    };
    const pull = "docker pull ghcr.io/codeonym-oss/";
    // No flow-reel is installed here, so whether its key is saved is a note.
    expect(await images("openai")).toEqual([`${pull}flow-reel:${supported}`, undefined, "note"]);
    expect(await images("qwen3-tts-0.6b")).toEqual([`${pull}flow-reel:${supported}`, `${pull}flow-reel-voice:${supported}`, "ok"]);
    // No voice: a silent reel, and a note to ask the person for one (GH-198).
    expect(await images(undefined)).toEqual([`${pull}flow-reel:${supported}`, undefined, "note"]);
    expect(readFileSync(fake.log, "utf8")).not.toMatch(/^(pull|build|run)/m);
  });

  it("fails a runtime outside the plugin's range, and finds the one installed beside the script", async () => {
    const fake = fakePath("range", { version: true, info: true, image: true });
    const old = await run(preflight, ["--version", "0.1.2", "--json"], fake.path);
    expect(old.status).toBe(1);
    const range = /^\*\*Supported runtime:\*\* `([^`]+)`$/m.exec(readFileSync(join(root, "plugin/references/language.md"), "utf8"))![1];
    expect(checks(old.stdout).runtime.detail).toBe(`flow-reel 0.1.2 (--version); this plugin supports ${range}`);
    const { dir, script } = project("a project/reels");
    mkdirSync(join(dir, "../node_modules/flow-reel"), { recursive: true });
    writeFileSync(join(dir, "../node_modules/flow-reel/package.json"), JSON.stringify({ version: supported }));
    const found = await run(preflight, ["--script", script, "--json"], fake.path);
    expect(found.status).toBe(0);
    expect(checks(found.stdout).runtime.detail).toContain(`flow-reel ${supported}`);
    expect(checks(found.stdout).script.status).toBe("ok");
  });

  it("checks that a cloud voice's key is saved for its server, never its value (GH-210)", async () => {
    const fake = fakePath("voices", { version: true, info: true, image: true });
    const { dir, script } = project("voices project");
    // A flow-reel installed in the workspace whose `key list --json` prints the saved keys.
    const keys: object[] = [];
    mkdirSync(join(dir, "node_modules/flow-reel/dist"), { recursive: true });
    writeFileSync(join(dir, "node_modules/flow-reel/package.json"), JSON.stringify({ version: supported }));
    writeFileSync(join(dir, "node_modules/flow-reel/dist/cli.js"), `console.log(require("fs").readFileSync(${JSON.stringify(join(dir, "keys.json"))}, "utf8"))`);
    const voice = async (config: unknown) => {
      writeFileSync(join(dir, "flow-reel.json"), JSON.stringify(config));
      writeFileSync(join(dir, "keys.json"), JSON.stringify(keys));
      const result = await run(preflight, ["--script", script, "--json"], fake.path, { OPENAI_API_KEY: "sk-in-the-environment" });
      return { ...checks(result.stdout).voice, exit: result.status };
    };
    expect(await voice(workspace())).toMatchObject({ exit: 0, detail: "no voice is set: the reel will be silent, with captions" });
    expect(await voice(workspace({ voice: { adapter: "qwen3-tts-0.6b" } }))).toMatchObject({ exit: 0, detail: expect.stringContaining("local voice") });
    // An exported key doesn't count.
    const missing = await voice(workspace({ voice: { adapter: "openai" } }));
    expect(missing).toMatchObject({ exit: 1, detail: "openai needs OPENAI_API_KEY (global), which isn't saved",
      fix: expect.stringContaining("npx flow-reel key set OPENAI_API_KEY --global") });
    keys.push({ name: "OPENAI_API_KEY", scope: "global", server: "https://api.openai.com", store: "keychain" });
    expect(await voice(workspace({ voice: { adapter: "openai" } }))).toMatchObject({ exit: 0, detail: "openai, key OPENAI_API_KEY (global) saved for https://api.openai.com" });
    expect(await voice(workspace({ voice: { adapter: "openai", baseUrl: "https://elsewhere.example/v1" } })))
      .toMatchObject({ exit: 1, detail: expect.stringContaining("would send OPENAI_API_KEY (global) to https://elsewhere.example") });
    // A local key is the workspace's own.
    const local = { adapter: "openai-compatible", baseUrl: "http://localhost:8880/v1", model: "kokoro", key: { name: "MY_KEY", scope: "local" } };
    keys.push({ name: "MY_KEY", scope: "local", workspace: "another12345", server: "http://localhost:8880", store: "file" });
    expect(await voice(workspace({ voice: local }))).toMatchObject({ exit: 1, detail: "openai-compatible needs MY_KEY (local), which isn't saved" });
    keys.push({ name: "MY_KEY", scope: "local", workspace: "k3v9q2m7x5ta", server: "http://localhost:8880", store: "file" });
    expect(await voice(workspace({ voice: local }))).toMatchObject({ exit: 0 });
    expect(await voice(workspace({ voice: { adapter: "openai", apiKey: "sk-in-the-file" } })))
      .toMatchObject({ exit: 1, detail: expect.stringContaining("voice.apiKey") });
    expect(await voice(workspace({ voice: { adapter: "openai-compatible", baseUrl: "http://localhost:8880/v1", model: "kokoro" } })))
      .toMatchObject({ exit: 0, detail: "openai-compatible at http://localhost:8880/v1, with no key" });
  });

  it("fails an app that doesn't answer or answers an error, and notes a redirect", async () => {
    const fake = fakePath("urls", { version: true, info: true, image: true });
    const url = async (u: string) => checks((await run(preflight, ["--version", supported, "--url", u, "--json"], fake.path)).stdout).url;
    expect(await url(`${base}/missing`)).toMatchObject({ status: "fail", detail: expect.stringContaining("404") });
    expect(await url(`${base}/login-wall`)).toMatchObject({ status: "note", detail: expect.stringContaining("/login") });
    expect(await url("http://127.0.0.1:1/")).toMatchObject({ status: "fail", detail: expect.stringContaining("start the app") });
    expect(await url("not a url")).toMatchObject({ status: "fail" });
  });

  it("fails outside a workspace, in one from before 0.8, and for a script not named <name>.reel.ts", async () => {
    const fake = fakePath("workspaces", { version: true, info: true, image: true });
    const at = async (script: string) => {
      const result = await run(preflight, ["--script", script, "--version", supported, "--json"], fake.path);
      return { exit: result.status, ...checks(result.stdout) };
    };
    const none = join(work, "no workspace");
    mkdirSync(none);
    writeFileSync(join(none, "demo.reel.ts"), "");
    expect(await at(join(none, "demo.reel.ts"))).toMatchObject({ exit: 1,
      workspace: { status: "fail", detail: expect.stringContaining("not a workspace"), fix: expect.stringContaining("flow-reel init") } });
    const { dir, script } = project("old project");
    writeFileSync(join(dir, "flow-reel.json"), JSON.stringify({ version: 1 }));
    expect(await at(script)).toMatchObject({ exit: 1, workspace: { status: "fail", detail: expect.stringContaining("before flow-reel 0.8") } });
    writeFileSync(join(dir, "flow-reel.json"), JSON.stringify(workspace()));
    writeFileSync(join(dir, "demo.ts"), "");
    expect(await at(join(dir, "demo.ts"))).toMatchObject({ exit: 1, workspace: { status: "ok" },
      script: { status: "fail", detail: expect.stringContaining("isn't named <name>.reel.ts") } });
  });

  it("rejects bad arguments with 2", async () => {
    expect((await run(preflight, ["--url"])).status).toBe(2);
    expect((await run(preflight, ["--wat"])).status).toBe(2);
  });
});

// Its reels are made with the runner's ffmpeg, which only Linux has.
describe.runIf(process.platform === "linux")("stills.mjs", () => {
  const reel = join(work, "a demo.reel");
  const cli = join(root, "src/cli.ts");

  /** A small real reel: a 2 s video with a sound track, a two-step transcript and a matching manifest. */
  function makeReel(dir: string) {
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(dir, { recursive: true });
    execFileSync("ffmpeg", ["-v", "error", "-f", "lavfi", "-i", "testsrc=s=320x180:r=30:d=2", "-f", "lavfi",
      "-i", "sine=d=2", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", "-shortest", join(dir, "video.mp4")]);
    writeFileSync(join(dir, "transcript.json"), JSON.stringify({ version: 2, video: { file: "video.mp4" }, steps: [
      { comment: "Open the | settings.", startMs: 0, actionEndMs: 500, endMs: 1000 },
      { comment: "Save.", startMs: 1000, actionEndMs: 1500, endMs: 2000 }] }));
    writeFileSync(join(dir, "manifest.json"), JSON.stringify({ version: 1, script: { file: "demo.ts", sha256: "a".repeat(64) },
      composer: { version: "0.2.0", platform: "linux/amd64" }, integration: "playwright", files: hashFiles(dir, listReelFiles(dir)) }));
  }

  it("writes a still at each step's start and end, a contact sheet and an index", async () => {
    makeReel(reel);
    const out = join(work, "stills out");
    const result = await run(stills, [reel, "--to", out, "--flow-reel", cli, "--json"]);
    expect(result.status, result.stderr).toBe(0);
    const report = JSON.parse(result.stdout);
    expect(report.media).toMatchObject({ width: 320, height: 180, audio: true });
    expect(report.frames.map((f: { at: string; ms: number }) => `${f.at}@${f.ms}`)).toEqual(["start@0", "end@950", "start@1000", "end@1950"]);
    for (const f of ["frame-000.png", "frame-003.png", "contact-sheet.png", "index.md"]) expect(existsSync(join(out, f)), f).toBe(true);
    expect(readFileSync(join(out, "index.md"), "utf8")).toContain("Open the \\| settings.");
  }, 60_000);

  it("stops on a reel that fails verify, and on a video that can't be read", async () => {
    makeReel(reel);
    writeFileSync(join(reel, "transcript.json"), "{}");
    const tampered = await run(stills, [reel, "--to", join(work, "t"), "--flow-reel", cli]);
    expect(tampered).toMatchObject({ status: 1, stderr: expect.stringContaining("transcript.json changed") });

    makeReel(reel);
    writeFileSync(join(reel, "video.mp4"), "not a video");
    writeFileSync(join(reel, "manifest.json"), JSON.stringify({ ...JSON.parse(readFileSync(join(reel, "manifest.json"), "utf8")),
      files: hashFiles(reel, listReelFiles(reel)) }));
    const broken = await run(stills, [reel, "--to", join(work, "b"), "--flow-reel", cli]);
    expect(broken).toMatchObject({ status: 1, stderr: expect.stringContaining("video.mp4 can't be read") });
  }, 60_000);

  it.each(["0.2.0", "0.2.0-cloud"])("runs ffmpeg in the image when the host has none: %s (GH-101)", async (tag) => {
    makeReel(reel);
    const image = `ghcr.io/codeonym-oss/flow-reel:${tag}`;
    const fake = fakePath(`stills-${tag}`, { version: true, info: true, image });
    // The fake docker can't run ffprobe; the log shows which image it was asked to run.
    await run(stills, [reel, "--to", join(work, `s-${tag}`), "--flow-reel", cli], fake.path);
    const runs = readFileSync(fake.log, "utf8").match(/^run .*$/gm);
    expect(runs).toHaveLength(1);
    expect(runs![0]).toContain(`--entrypoint ffprobe ${image} `);
  }, 60_000);

  it("refuses an output inside the reel, a folder that isn't a reel, and runs without ffmpeg or an image only to say so", async () => {
    makeReel(reel);
    expect((await run(stills, [reel, "--to", join(reel, "stills"), "--flow-reel", cli])).status).toBe(2);
    expect((await run(stills, [work, "--to", join(work, "x"), "--flow-reel", cli])).status).toBe(2);
    const fake = fakePath("no-ffmpeg", { version: true, info: true, image: false });
    const none = await run(stills, [reel, "--to", join(work, "n"), "--flow-reel", cli], fake.path);
    expect(none).toMatchObject({ status: 2, stderr: expect.stringContaining("install ffmpeg") });
    expect(readFileSync(fake.log, "utf8")).not.toMatch(/^(pull|build|run)/m);
  }, 60_000);
});
