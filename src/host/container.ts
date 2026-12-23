// Runs one phase of a run in a container (GH-108 decision 011): it sees only what the phase reads, says what it does as
// JSON lines, and ends when this process does.
import { spawn } from "node:child_process";
import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { type ContainerInput, type ContainerMessage, type ContainerRequest, type Steering, MOUNTS, READS, lineReader, messageReader } from "../container/protocol.ts";
import type { Question } from "../composer/interrupt.ts";
import type { PhaseProgress } from "../composer/progress.ts";
import type { Engine } from "./engine.ts";
import type { Screen } from "./screen.ts";

export interface PhaseContainer {
  engine: Engine;
  image: string;
  /** The container's name, unique on this computer. */
  name: string;
  /** The run's folder. */
  runDir: string;
  /** The folder the phase writes to. */
  out: string;
  request: ContainerRequest;
  uid: number;
  gid: number;
  /** The computer's GPU, when a container can use it. */
  gpu?: Gpu;
}

/** A GPU's device folder, and the groups that may open its render nodes. */
export interface Gpu { path: string; groups: number[] }

/** The GPU a container can be given: Linux's render nodes. Docker Desktop's containers run in a virtual machine without one. */
export function findGpu(engine: Engine, path = "/dev/dri", platform: NodeJS.Platform = process.platform): Gpu | undefined {
  if (platform !== "linux" || engine.desktop) return undefined;
  try {
    const nodes = readdirSync(path).filter((name) => name.startsWith("renderD"));
    return nodes.length ? { path, groups: [...new Set(nodes.map((name) => statSync(join(path, name)).gid))] } : undefined;
  } catch { return undefined; }
}

/** Podman without root can't name the host's groups; it keeps the person's own instead. */
const gpuArgs = ({ path, groups }: Gpu, engine: Engine) =>
  ["--device", path, ...(engine.kind === "podman" ? ["--group-add", "keep-groups"] : groups.flatMap((group) => ["--group-add", String(group)]))];

/** Only recording and checking need a network, the app's; a voice is asked by the run's process (GH-112 decision 001). */
const offline = (request: ContainerRequest) => request.phase !== "record" && request.phase !== "check";

/** The phases that draw. */
const DRAWS = new Set<ContainerRequest["phase"]>(["record", "check", "render"]);

export function containerArgs({ engine, image, name, runDir, out, request, uid, gid, gpu }: PhaseContainer): string[] {
  return [
    "run", "--rm", "--init", "--interactive", "--shm-size=1g", "--name", name,
    ...READS[request.phase].flatMap((mount) => ["-v", `${join(runDir, mount)}:${MOUNTS[mount]}:ro`]),
    "-v", `${out}:${MOUNTS.out}`,
    ...(engine.kind === "podman" ? ["--userns=keep-id"] : ["--user", `${uid}:${gid}`]),
    ...(gpu && DRAWS.has(request.phase) ? gpuArgs(gpu, engine) : []),
    ...(offline(request) ? ["--network", "none"] : engine.desktop ? ["-e", "FLOW_REEL_HOST_MAP=1"] : ["--network", "host"]),
    image, JSON.stringify(request),
  ];
}

export interface PhaseHooks {
  report(progress: PhaseProgress): void;
  /** Who watches the recording's screen, for the live picture. */
  screen?: Screen;
  /** A line the container printed that isn't a message: diagnostics, a script's own output. */
  log(line: string): void;
  /** Ends the container early. */
  signal?: AbortSignal;
  /** Holds inside a phase that runs a script (GH-222 decision 002): what to tell its container, and that it stopped
   * before a step. */
  gates?: Gates;
}

export interface Gates {
  /** `send` reaches the container until the returned function is called. */
  attach(send: (input: Steering) => void): () => void;
  held(step: number): void;
  /** The script asks a person something (GH-224). */
  asked(question: Question): void;
  /** The element the question waited for appeared. */
  resolved(): void;
}

const GRACE_MS = 5000;

/** Runs the phase; resolves when it finished, and rejects with what it said went wrong. */
export function runContainer(phase: PhaseContainer, { report, log, signal, screen, gates }: PhaseHooks): Promise<void> {
  const { engine, name } = phase;
  return new Promise((resolve, reject) => {
    signal?.throwIfAborted();
    const child = spawn(engine.command, containerArgs({ gpu: findGpu(phase.engine), ...phase }), { stdio: ["pipe", "pipe", "pipe"], windowsHide: true });
    let failure: string | undefined;
    const messages = messageReader((message: ContainerMessage) => {
      if (message.type === "failed") failure = message.message;
      else if (message.type === "picture") screen?.picture(message.jpeg);
      else if (message.type === "gate") gates?.held(message.step);
      else if (message.type === "interrupt") gates?.asked(message.question);
      else if (message.type === "resolved") gates?.resolved();
      else report(message);
    }, log);
    const diagnostics = lineReader(log);
    let last = "";
    child.stdout.setEncoding("utf8").on("data", (chunk: string) => messages.push(chunk));
    child.stderr.setEncoding("utf8").on("data", (chunk: string) => { last = (last + chunk).slice(-2000); diagnostics.push(chunk); });
    // Closing its input tells the container to end; one that doesn't is removed.
    const stop = () => {
      child.stdin.end();
      setTimeout(() => { spawn(engine.command, ["rm", "--force", name], { stdio: "ignore", windowsHide: true }).on("error", () => {}); }, GRACE_MS).unref();
      // An engine that doesn't answer doesn't keep the run from ending.
      setTimeout(() => child.kill("SIGKILL"), 2 * GRACE_MS).unref();
    };
    signal?.addEventListener("abort", stop, { once: true });
    const say = (input: ContainerInput) => { if (child.stdin.writable) child.stdin.write(`${input}\n`); };
    const detach = phase.request.phase === "record" ? screen?.attach(say) : undefined;
    const unsteer = phase.request.phase === "record" || phase.request.phase === "check" ? gates?.attach(say) : undefined;
    child.stdin.on("error", () => {}); // the container is gone; its exit says so
    child.once("error", (error) => reject(new Error(`${engine.command} could not start: ${error.message}`, { cause: error })));
    child.once("close", (code, killed) => {
      signal?.removeEventListener("abort", stop);
      detach?.();
      unsteer?.();
      messages.end();
      diagnostics.end();
      if (signal?.aborted) reject(signal.reason as Error);
      else if (code === 0) resolve();
      else reject(new Error(failure ?? `the ${phase.request.phase} container ended unexpectedly (${killed ?? `exit ${code}`})${last.trim() ? `:\n${last.trim()}` : ""}`));
    });
  });
}
