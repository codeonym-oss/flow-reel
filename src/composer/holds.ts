// Holds inside a phase that runs a script (GH-222 decision 002): the run's process says `hold`, `step` and `release` on
// the container's input, and the script stops before each step while a hold is wanted. An interrupt holds it where it
// is until the run's process says `answer` (GH-224).
import { setTimeout as sleep } from "node:timers/promises";
import type { Question } from "./interrupt.ts";

const LOOK_MS = 500;

export interface Holds {
  /** A line from the container's input; other lines are ignored. */
  input(line: string): void;
  /** Whether the next step is to be held before. */
  readonly wanted: boolean;
  /** Waits until the person lets the run go on; at once when the hold was let go meanwhile. */
  wait(): Promise<void>;
  /** Before step `step`: when a hold is wanted, `pause`s, says so, waits, and `resume`s. */
  before(step: number, around?: Around): Promise<void>;
  /** Asks `question`: `pause`s, says so, waits for the answer or for `appeared` to be true, and `resume`s. Resolves to
   * the value typed, if any. */
  ask(question: Question, around?: Around, appeared?: () => Promise<boolean>): Promise<string | undefined>;
}

export interface Around { pause(): Promise<void>; resume(): Promise<void> }

/** What the run's process is told: that the script stopped before a step, that it asks a question, and that the
 * element the question waited for appeared. */
export interface Told { held(step: number): void; asked(question: Question): void; resolved(): void }

export function holds(told: Partial<Told> = {}): Holds {
  let wanted = false;
  let go: (() => void) | undefined;
  let answer: ((value: string | undefined) => void) | undefined;
  return {
    input(line) {
      if (line.startsWith("answer ")) {
        const { value } = JSON.parse(line.slice("answer ".length)) as { value?: string };
        answer?.(value);
        answer = undefined;
      } else if (line === "hold") wanted = true;
      else if (line === "step" || line === "release") {
        if (line === "release") wanted = false;
        go?.();
        go = undefined;
      }
    },
    get wanted() { return wanted; },
    wait: () => wanted ? new Promise<void>((resolve) => { go = resolve; }) : Promise.resolve(),
    async before(step, around) {
      if (!wanted) return;
      await around?.pause();
      told.held?.(step);
      await this.wait();
      await around?.resume();
    },
    async ask(question, around, appeared) {
      await around?.pause();
      try {
        const answered = new Promise<string | undefined>((resolve) => { answer = resolve; });
        told.asked?.(question);
        let done = false;
        void answered.then(() => { done = true; });
        if (appeared) {
          void (async () => {
            while (!done) {
              if (await appeared().catch(() => false)) {
                if (done) return;
                told.resolved?.();
                answer?.(undefined);
                answer = undefined;
                return;
              }
              await sleep(LOOK_MS);
            }
          })();
        }
        return await answered;
      } finally { await around?.resume(); }
    },
  };
}
