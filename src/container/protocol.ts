// What a run's process and its containers say to each other (GH-108 decision 011). The process passes one request as the
// container's argument; the container answers with one JSON message per line on its output, and ends when its input
// closes. Both sides are the same version of flow-reel: the image's tag is the package's version.
import type { Brand } from "../composer/cards/brand.ts";
import type { Question } from "../composer/interrupt.ts";
import type { PhaseProgress } from "../composer/progress.ts";
import type { VoiceSettings } from "../settings.ts";

/** The phases that need the browser, the voice or ffmpeg, so a container. `unattended`: nobody answers an interrupt
 * (GH-224 decision 003). */
export type ContainerRequest =
  | { phase: "record"; script: string; brand: Brand; integration: string; unattended?: true }
  /** The script's steps in the app, with no capture (GH-168 decision 002). */
  | { phase: "check"; script: string; brand: Brand; integration: string; unattended?: true }
  | { phase: "voice"; voice: VoiceSettings }
  | { phase: "render"; brand: Brand }
  /** A GIF of the reel the run copied (GH-187 decision 001). */
  | { phase: "gif" }
  /** The reel the run copied, cropped to a shape along its focus track (GH-294). */
  | { phase: "reframe"; shape: "vertical" | "square" };

export type ContainerMessage = PhaseProgress
  /** The last message of a phase that didn't finish; the container's exit code isn't 0 either. */
  | { type: "failed"; message: string }
  /** A picture of the virtual screen, a base64 JPEG, while someone watches the recording (GH-138 decision 001). */
  | { type: "picture"; jpeg: string }
  /** It stopped before step `step` (0-based), held, until its input says `step` or `release` (GH-222 decision 002). */
  | { type: "gate"; step: number }
  /** An interrupt asks a person something; `answer` on its input ends it (GH-224). */
  | { type: "interrupt"; question: Question }
  /** The element the interrupt waited for appeared: the script goes on. */
  | { type: "resolved" };

/** What a run's process says to its container, one per line on its input: someone watches the recording, or nobody;
 * hold before the next step, go on to the next step and hold there, or go on; or a person's input to the held run, as
 * `input` and its JSON (GH-223 decision 001); or the answer to an interrupt, as `answer` and `{ value? }` (GH-224). */
export type ContainerInput = "watch" | "unwatch" | Steering;
export type Steering = "hold" | "step" | "release" | `input ${string}` | `answer ${string}`;

/** Where a container finds what its phase reads, and writes. Each is a mount, read-only except `out`. */
export const MOUNTS = { scripts: "/scripts", previous: "/previous", spoken: "/spoken", record: "/record", voice: "/voice", plan: "/plan", reel: "/reel", out: "/out" } as const;
export type Mount = keyof typeof MOUNTS;

/** The mounts each phase gets, besides `out`. */
export const READS: Record<ContainerRequest["phase"], readonly Exclude<Mount, "out">[]> = {
  record: ["scripts"],
  check: ["scripts"],
  voice: ["record", "previous", "spoken"],
  render: ["scripts", "record", "voice", "plan"],
  gif: ["reel"],
  reframe: ["reel"],
};

/** Cuts a stream's text into lines, whatever pieces it arrives in. Empty lines are left out. */
export function lineReader(line: (text: string) => void) {
  let rest = "";
  return {
    push(chunk: string) {
      const lines = (rest + chunk).split("\n");
      rest = lines.pop()!;
      for (const text of lines) if (text) line(text);
    },
    end() {
      if (rest) line(rest);
      rest = "";
    },
  };
}

/** Reads the messages in a container's output; a line that isn't one is passed to `stray`. */
export const messageReader = (message: (message: ContainerMessage) => void, stray: (line: string) => void) => lineReader((text) => {
  let value: unknown;
  try { value = JSON.parse(text); } catch { return stray(text); }
  if (typeof value === "object" && value !== null && "type" in value) message(value as ContainerMessage);
  else stray(text);
});
