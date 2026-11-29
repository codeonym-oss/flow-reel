// What a client can send to a run's process: one JSON line per command, answered by one JSON line (epic GH-107 decision 031,
// GH-108 decision 011). Pure; the host carries the lines.

import { type Input, readInput } from "../composer/input.ts";

export type { Input };

export const CONTROL_VERSION = 2;

/**
 * The commands this version takes. `picture` keeps the connection, which then carries the live picture (GH-138).
 * `hold`, `step` and `release` come on a connection the client keeps: the one that holds the run controls it until it
 * releases it or closes (GH-221 decision 001).
 */
export const COMMANDS = ["cancel", "picture", "hold", "step", "release", "input", "answer"] as const;
export type Command = typeof COMMANDS[number];
/** The commands only the controlling connection may send once a run is held or about to be. */
export const CONTROLLING: readonly Command[] = ["hold", "step", "release", "input", "answer"];

export type Answer = { ok: true } | { ok: false; error: string };

/** One picture of the live screen, a base64 JPEG, as a line after `picture`'s answer. */
export const pictureLine = (jpeg: string): string => `${JSON.stringify({ picture: jpeg })}\n`;
export const readPicture = (line: string): string => String((JSON.parse(line) as { picture?: unknown }).picture);

/** `token` proves the client can read the run's folder; `by` names the client that holds it ("the studio"); `input`
 * comes with the `input` command, and `value`, the value typed, with `answer` (GH-224). */
export const commandLine = (command: Command, token: string, by?: string, extra: { input?: Input; value?: string } = {}): string =>
  `${JSON.stringify({ v: CONTROL_VERSION, token, command, ...(by === undefined ? {} : { by }), ...extra })}\n`;
export const answerLine = (answer: Answer): string => `${JSON.stringify(answer)}\n`;

/** The command a line holds, who sends it, and the input it carries; throws saying why it is refused. */
export function readCommand(line: string, token: string): { command: Command; by: string; input?: Input; value?: string } {
  let parsed: unknown;
  try { parsed = JSON.parse(line); } catch { throw new Error("the command isn't JSON"); }
  const { v, token: given, command, by, input, value } = (typeof parsed === "object" && parsed !== null ? parsed : {}) as Record<string, unknown>;
  if (given !== token) throw new Error("the command's token isn't the run's");
  if (v !== CONTROL_VERSION) throw new Error(`the command has version ${JSON.stringify(v)}; this run takes version ${CONTROL_VERSION}`);
  if (!(COMMANDS as readonly unknown[]).includes(command)) throw new Error(`unknown command ${JSON.stringify(command)}; this run takes ${COMMANDS.join(", ")}`);
  if (command === "hold" && (typeof by !== "string" || !by)) throw new Error("hold must say who holds the run");
  if (command === "answer" && value !== undefined && typeof value !== "string") throw new Error("an answer's value must be text");
  return { command: command as Command, by: typeof by === "string" ? by : "a client", ...(command === "input" ? { input: readInput(input) } : {}),
    ...(command === "answer" && value !== undefined ? { value: value as string } : {}) };
}

export function readAnswer(line: string): Answer {
  const value = JSON.parse(line) as { ok?: unknown; error?: unknown };
  return value.ok === true ? { ok: true } : { ok: false, error: String(value.error) };
}
