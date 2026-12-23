// How long a card's transitions last.
import { TRANSITIONS } from "./brand.ts";
import type { CardJob } from "./job.ts";

/** The length of a card's transitions in frames, so that both fit in the card's frames. */
export function transitionFrames(job: Pick<CardJob, "enter" | "exit" | "frames">, fps: number): [enter: number, exit: number] {
  const [enter, exit] = [TRANSITIONS[job.enter], TRANSITIONS[job.exit]].map((ms) => Math.round(ms * fps / 1000));
  const room = Math.max(0, job.frames - 1);
  if (enter + exit <= room) return [enter, exit];
  const k = room / (enter + exit);
  return [Math.floor(enter * k), Math.floor(exit * k)];
}
