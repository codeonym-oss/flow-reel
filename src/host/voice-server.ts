// The voice server (GH-112 decision 002): the local voice's model, loaded once in its own container, answering the speech
// API on 127.0.0.1. A run that needs it starts it; it stops itself after 30 minutes without a request. The run finds it
// through the engine (GH-197 decision 001): the container's name, its version's label, and the port the engine chose.
import { spawn } from "node:child_process";
import { type Engine, ensureImage } from "./engine.ts";

export const SERVER = "flow-reel-voice";
const PORT = 8000;
const LABEL = "flow-reel.version";

interface Answer { status: number | null; stdout: string; stderr: string }
export type Exec = (engine: Engine, args: string[]) => Promise<Answer>;

const exec: Exec = (engine, args) => new Promise((resolve) => {
  const child = spawn(engine.command, args, { stdio: ["ignore", "pipe", "pipe"], windowsHide: true });
  let stdout = "";
  let stderr = "";
  child.stdout.on("data", (chunk) => { stdout += chunk; });
  child.stderr.on("data", (chunk) => { stderr += chunk; });
  child.on("error", (error) => resolve({ status: null, stdout, stderr: error.message }));
  child.on("close", (status) => resolve({ status, stdout, stderr }));
});

export type ServerStatus = { running: false } | { running: true; version: string; url: string; ready: boolean };

export interface ServerOptions {
  exec?: Exec;
  fetch?: typeof fetch;
  /** Makes sure the image is on this computer. */
  ensureImage?: typeof ensureImage;
  /** How long a start waits for the model to load. */
  timeoutMs?: number;
  pollMs?: number;
}

/** The running server's version, or undefined when none runs. */
async function runningVersion(engine: Engine, run: Exec): Promise<string | undefined> {
  const inspect = await run(engine, ["inspect", "--format", `{{.State.Running}} {{index .Config.Labels "${LABEL}"}}`, SERVER]);
  const [running, version = ""] = inspect.stdout.trim().split(" ");
  return inspect.status === 0 && running === "true" ? version : undefined;
}

/** Whether the server runs, which version, where, and whether its model is loaded. */
export async function voiceServerStatus(engine: Engine, { exec: run = exec, fetch: send = fetch }: ServerOptions = {}): Promise<ServerStatus> {
  const version = await runningVersion(engine, run);
  if (version === undefined) return { running: false };
  const address = (await run(engine, ["port", SERVER, `${PORT}/tcp`])).stdout.trim().split("\n")[0];
  if (!address) return { running: false };
  const ready = await send(`http://${address}/health`, { signal: AbortSignal.timeout(2000) }).then((r) => r.ok, () => false);
  return { running: true, version, url: `http://${address}/v1`, ready };
}

/** Stops the server; resolves to whether one was running. */
export async function stopVoiceServer(engine: Engine, { exec: run = exec }: ServerOptions = {}): Promise<boolean> {
  const running = await runningVersion(engine, run) !== undefined;
  await run(engine, ["rm", "--force", SERVER]);
  return running;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** The server's endpoint root, once its model is loaded: started when it isn't running, replaced when it is another version's. */
export async function startVoiceServer(engine: Engine, version: string, say: (message: string) => void,
  options: ServerOptions = {}): Promise<string> {
  const { exec: run = exec, ensureImage: ensure = ensureImage, timeoutMs = 600_000, pollMs = 1000 } = options;
  let status = await voiceServerStatus(engine, options);
  if (status.running && status.version !== version) {
    say(`stopping the voice server of flow-reel ${status.version || "unknown"}`);
    await run(engine, ["rm", "--force", SERVER]);
    status = { running: false };
  }
  if (!status.running) {
    const image = await ensure(engine, version, "voice", say);
    // One that stopped by itself keeps its name until it is removed.
    await run(engine, ["rm", "--force", SERVER]);
    say("starting the voice server; its model loads once, in about a minute");
    const started = await run(engine, ["run", "--detach", "--init", "--name", SERVER, "--label", `${LABEL}=${version}`,
      "--publish", `127.0.0.1::${PORT}`, image]);
    // Another run may have started it meanwhile.
    if (started.status !== 0 && !/already in use|conflict/i.test(started.stderr)) {
      throw new Error(`the voice server could not start: ${started.stderr.trim()}`);
    }
  }
  for (const deadline = Date.now() + timeoutMs; ;) {
    status = await voiceServerStatus(engine, options);
    if (status.running && status.ready) return status.url;
    if (!status.running) {
      const logs = await run(engine, ["logs", "--tail", "20", SERVER]);
      throw new Error(`the voice server stopped: ${`${logs.stdout}${logs.stderr}`.trim() || "it printed nothing"}`);
    }
    if (Date.now() > deadline) throw new Error(`the voice server didn't load its model within ${Math.round(timeoutMs / 1000)} s`);
    await sleep(pollMs);
  }
}
