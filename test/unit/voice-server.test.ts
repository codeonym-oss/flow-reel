// The voice server's lifecycle (GH-197 decision 001): a run finds it through the engine, starts it when it isn't running,
// replaces another version's, and waits until its model is loaded.
import { expect, it } from "vitest";
import type { Engine } from "../../src/host/engine.ts";
import { type Exec, startVoiceServer, stopVoiceServer, voiceServerStatus } from "../../src/host/voice-server.ts";

const engine = { command: "docker", kind: "docker", desktop: false } as Engine;

/** An engine holding at most one `flow-reel-voice` container, whose model loads after `loadPolls` health checks. */
function fakeEngine(container?: { version: string; running: boolean }, { loadPolls = 0, exitOnStart = false } = {}) {
  const calls: string[] = [];
  let polls = 0;
  const exec: Exec = async (_, args) => {
    calls.push(args.slice(0, 2).join(" "));
    const ok = (stdout = "") => ({ status: 0, stdout, stderr: "" });
    switch (args[0]) {
      case "inspect": return container ? ok(`${container.running} ${container.version}\n`) : { status: 1, stdout: "", stderr: "no such object" };
      case "port": return container?.running ? ok("127.0.0.1:49153\n") : { status: 1, stdout: "", stderr: "" };
      case "rm": container = undefined; return ok();
      case "run":
        container = { version: args[args.indexOf("--label") + 1].split("=")[1], running: !exitOnStart };
        return ok("id\n");
      case "logs": return { status: 0, stdout: "", stderr: "Qwen TTS: model files are missing\n" };
      default: throw new Error(`unexpected ${args.join(" ")}`);
    }
  };
  const fetch = (async () => new Response(null, { status: polls++ >= loadPolls ? 200 : 503 })) as unknown as typeof globalThis.fetch;
  const ensureImage = async (_: Engine, version: string) => `ghcr.io/codeonym-oss/flow-reel-voice:${version}`;
  return { exec, fetch, ensureImage, calls, container: () => container, pollMs: 1 };
}

it("reports no server, then where a running one answers and whether its model is loaded", async () => {
  expect(await voiceServerStatus(engine, fakeEngine())).toEqual({ running: false });
  expect(await voiceServerStatus(engine, fakeEngine({ version: "0.8.0", running: false }))).toEqual({ running: false });
  expect(await voiceServerStatus(engine, fakeEngine({ version: "0.8.0", running: true }, { loadPolls: 1 })))
    .toEqual({ running: true, version: "0.8.0", url: "http://127.0.0.1:49153/v1", ready: false });
});

it("starts a server on a port the engine picks, labeled with its version, and waits for its model", async () => {
  const fake = fakeEngine(undefined, { loadPolls: 3 });
  const said: string[] = [];
  expect(await startVoiceServer(engine, "0.8.0", (m) => said.push(m), fake)).toBe("http://127.0.0.1:49153/v1");
  expect(fake.container()).toEqual({ version: "0.8.0", running: true });
  expect(fake.calls).toContain("run --detach");
  expect(said.at(-1)).toMatch(/starting the voice server/);
});

it("uses a running server of this version, and replaces another version's", async () => {
  const same = fakeEngine({ version: "0.8.0", running: true });
  await startVoiceServer(engine, "0.8.0", () => {}, same);
  expect(same.calls).not.toContain("run --detach");

  const other = fakeEngine({ version: "0.7.9", running: true });
  const said: string[] = [];
  await startVoiceServer(engine, "0.8.0", (m) => said.push(m), other);
  expect(said[0]).toBe("stopping the voice server of flow-reel 0.7.9");
  expect(other.container()).toEqual({ version: "0.8.0", running: true });
});

it("says what the server printed when it stops before its model is loaded", async () => {
  await expect(startVoiceServer(engine, "0.8.0", () => {}, fakeEngine(undefined, { exitOnStart: true })))
    .rejects.toThrow("the voice server stopped: Qwen TTS: model files are missing");
});

it("gives up when the model doesn't load in time", async () => {
  await expect(startVoiceServer(engine, "0.8.0", () => {}, { ...fakeEngine(undefined, { loadPolls: Infinity }), timeoutMs: 20 }))
    .rejects.toThrow("didn't load its model within");
});

it("stops a running server, and says whether one was running", async () => {
  const fake = fakeEngine({ version: "0.8.0", running: true });
  expect(await stopVoiceServer(engine, fake)).toBe(true);
  expect(fake.container()).toBeUndefined();
  expect(await stopVoiceServer(engine, fake)).toBe(false);
});
