// The local socket a run's process takes commands on (GH-108 decision 011): a Unix socket in a folder only the person can
// open, or a named pipe on Windows. The run's folder holds its address and a token, so whoever can't read the folder can't
// command the run.
import { createHash, randomBytes } from "node:crypto";
import { existsSync, lstatSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import { type Socket, connect, createServer } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { lineReader } from "../container/protocol.ts";
import { CONTROLLING, type Command, type Input, answerLine, commandLine, pictureLine, readAnswer, readCommand, readPicture } from "../run/control.ts";
import { writePrivate } from "./files.ts";
import { type Screen, newestOnly } from "./screen.ts";

const CONTROL_FILE = "control.json";
const LONGEST_LINE = 64 * 1024;
const ANSWER_MS = 10_000;

interface Control { address: string; token: string }

function addressFor(runDir: string): string {
  const name = createHash("sha256").update(resolve(runDir)).digest("hex").slice(0, 16);
  if (process.platform === "win32") return `\\\\.\\pipe\\flow-reel-${name}`;
  // Not in the run's folder: a Unix socket's path can't be longer than about 100 bytes.
  const uid = process.getuid!();
  const runtime = process.env.XDG_RUNTIME_DIR;
  const dir = join(runtime && existsSync(runtime) ? runtime : tmpdir(), `flow-reel-${uid}`);
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const stat = lstatSync(dir);
  if (!stat.isDirectory() || stat.uid !== uid || stat.mode & 0o077) throw new Error(`${dir} must be a folder only you can open: remove it and try again`);
  return join(dir, `${name}.sock`);
}

/** What the run's process does with the commands: `command` and `input` throw to refuse one; `away` is told when the
 * controlling connection closes (GH-221 decision 001). */
export interface Commands {
  command(command: Exclude<Command, "picture" | "input" | "answer">, by: string): void;
  /** A person's input, from the connection that holds the run (GH-223 decision 001). */
  input(input: Input): void;
  /** The answer to the interrupt that holds the run, with the value typed (GH-224). */
  answer(value?: string): void;
  away(): void;
}

/**
 * Takes commands for a run until it is closed. `picture` is answered here: the connection then carries `screen`'s
 * pictures until it closes. The connection that holds the run controls it: another one's `hold`, `step` or `release`
 * is refused until it releases the run or closes, and only it sends input. Only the run's owner may listen.
 */
export async function listen(runDir: string, handle: Commands, screen?: Screen): Promise<{ close(): void }> {
  const address = addressFor(runDir);
  const token = randomBytes(16).toString("hex");
  // A process that was killed leaves its socket behind.
  if (process.platform !== "win32") rmSync(address, { force: true });
  const open = new Set<Socket>();
  let controller: { socket: Socket; by: string; since: Date } | undefined;
  const server = createServer((socket) => {
    open.add(socket);
    socket.on("close", () => {
      open.delete(socket);
      if (controller?.socket !== socket) return;
      controller = undefined;
      handle.away();
    }).on("error", () => {});
    let unread = 0;
    let watching = false;
    const lines = lineReader((line) => {
      if (watching) return;
      let answer: Parameters<typeof answerLine>[0] = { ok: true };
      try {
        const { command, by, input, value } = readCommand(line, token);
        const others = () => `${controller!.by} controls it, since ${controller!.since.toTimeString().slice(0, 5)}`;
        if (command === "input") {
          if (controller && controller.socket !== socket) throw new Error(others());
          handle.input(input!);
          // A run an interrupt holds is nobody's: the first to use its screen controls it (GH-224 decision 001).
          if (!controller) controller = { socket, by, since: new Date() };
        } else if (command === "answer") {
          if (controller && controller.socket !== socket) throw new Error(others());
          handle.answer(value);
          controller = undefined;
        } else if (command === "picture") {
          if (!screen) throw new Error("this run has no live picture");
          watching = true;
        } else {
          if (CONTROLLING.includes(command) && controller && controller.socket !== socket) throw new Error(others());
          handle.command(command, by);
          if (command === "hold") controller = { socket, by, since: new Date() };
          else if (command === "release") controller = undefined;
        }
      } catch (error) { answer = { ok: false, error: (error as Error).message }; }
      socket.write(answerLine(answer));
      if (watching) {
        const send = newestOnly<string>((jpeg, sent) => { if (socket.writable) socket.write(pictureLine(jpeg), () => sent()); });
        socket.once("close", screen!.watch(send));
      }
    });
    socket.setEncoding("utf8").on("data", (chunk: string) => {
      unread = chunk.includes("\n") ? chunk.length - chunk.lastIndexOf("\n") : unread + chunk.length;
      if (unread > LONGEST_LINE) socket.destroy();
      else lines.push(chunk);
    });
  });
  await new Promise<void>((done, fail) => { server.once("error", fail).listen(address, done); });
  const file = join(runDir, CONTROL_FILE);
  writePrivate(file, JSON.stringify({ address, token } satisfies Control));
  return { close() {
    rmSync(file, { force: true });
    for (const socket of open) socket.destroySoon();
    server.close();
  } };
}

/** The run's process isn't there to take a command. */
export class NotListening extends Error {}

/** Sends a command to a run's process and waits for its answer; throws why it is refused, or NotListening. */
export async function sendCommand(runDir: string, command: Command): Promise<void> {
  let control: Control;
  try { control = JSON.parse(readFileSync(join(runDir, CONTROL_FILE), "utf8")) as Control; }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") throw new NotListening("it isn't running");
    throw error;
  }
  const answer = await new Promise<ReturnType<typeof readAnswer>>((done, fail) => {
    const socket = connect(control.address);
    const lines = lineReader((line) => {
      socket.destroy();
      try { done(readAnswer(line)); } catch (error) { fail(error as Error); }
    });
    socket.setEncoding("utf8").setTimeout(ANSWER_MS)
      .on("connect", () => socket.write(commandLine(command, control.token)))
      .on("data", (chunk: string) => lines.push(chunk))
      .on("timeout", () => socket.destroy(new Error("its process doesn't answer")))
      .on("error", (error: NodeJS.ErrnoException) => fail(["ENOENT", "ECONNREFUSED", "ECONNRESET", "EPIPE"].includes(error.code ?? "")
        ? new NotListening("it isn't running", { cause: error }) : error))
      .on("close", () => fail(new NotListening("it ended")));
  });
  if (!answer.ok) throw new Error(answer.error);
}

/** A connection that controls a run (GH-221 decision 001): its commands, answered in order, until it is closed. */
export interface Controlling {
  send(command: Exclude<Command, "picture" | "input" | "answer">): Promise<void>;
  /** A person's input to the held run (GH-223). */
  input(input: Input): Promise<void>;
  /** Answers the interrupt that holds the run (GH-224). */
  answer(value?: string): Promise<void>;
  close(): void;
}

/** Opens a connection to command a run as `by`; throws NotListening when its process isn't there. */
export async function openControl(runDir: string, by: string): Promise<Controlling> {
  let control: Control;
  try { control = JSON.parse(readFileSync(join(runDir, CONTROL_FILE), "utf8")) as Control; }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") throw new NotListening("it isn't running");
    throw error;
  }
  const waiting: { done(): void; fail(error: Error): void }[] = [];
  const socket = connect(control.address);
  const lines = lineReader((line) => {
    const answer = readAnswer(line);
    const next = waiting.shift();
    if (answer.ok) next?.done(); else next?.fail(new Error(answer.error));
  });
  await new Promise<void>((done, fail) => {
    socket.setEncoding("utf8").once("connect", done)
      .on("error", (error: NodeJS.ErrnoException) => fail(new NotListening("it isn't running", { cause: error })));
  });
  socket.on("data", (chunk: string) => lines.push(chunk))
    .on("close", () => { for (const next of waiting.splice(0)) next.fail(new NotListening("it ended")); });
  const line = (text: string) => {
    if (socket.destroyed) return Promise.reject(new NotListening("it ended"));
    return new Promise<void>((done, fail) => { waiting.push({ done, fail }); socket.write(text); });
  };
  return {
    send: (command) => line(commandLine(command, control.token, by)),
    input: (input) => line(commandLine("input", control.token, by, { input })),
    answer: (value) => line(commandLine("answer", control.token, by, value === undefined ? {} : { value })),
    close() { socket.destroy(); },
  };
}

/**
 * Watches a run's live picture: `picture` gets each one, a JPEG, until `signal` aborts or the run's process ends.
 * Resolves then; throws why it is refused, or NotListening.
 */
export async function watchPictures(runDir: string, picture: (jpeg: Buffer) => void, signal: AbortSignal): Promise<void> {
  let control: Control;
  try { control = JSON.parse(readFileSync(join(runDir, CONTROL_FILE), "utf8")) as Control; }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") throw new NotListening("it isn't running");
    throw error;
  }
  if (signal.aborted) return;
  await new Promise<void>((done, fail) => {
    const socket = connect(control.address);
    let answered = false;
    const lines = lineReader((line) => {
      if (answered) {
        try { picture(Buffer.from(readPicture(line), "base64")); } catch { /* a line that isn't a picture is skipped */ }
        return;
      }
      answered = true;
      const answer = readAnswer(line);
      if (!answer.ok) { socket.destroy(); fail(new Error(answer.error)); }
    });
    const stop = () => socket.destroy();
    signal.addEventListener("abort", stop, { once: true });
    socket.setEncoding("utf8")
      .on("connect", () => socket.write(commandLine("picture", control.token)))
      .on("data", (chunk: string) => lines.push(chunk))
      .on("error", (error: NodeJS.ErrnoException) => { if (!answered) fail(new NotListening("it isn't running", { cause: error })); })
      .on("close", () => { signal.removeEventListener("abort", stop); done(); });
  });
}
