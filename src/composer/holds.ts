// Holds inside a phase that runs a script (GH-222 decision 002): the run's process says `hold`, `step` and `release` on
// the container's input, and the script stops before each step while a hold is wanted.

export interface Holds {
  /** A line from the container's input; other lines are ignored. */
  input(line: string): void;
  /** Whether the next step is to be held before. */
  readonly wanted: boolean;
  /** Waits until the person lets the run go on; at once when the hold was let go meanwhile. */
  wait(): Promise<void>;
  /** Before step `step`: when a hold is wanted, `pause`s, says so, waits, and `resume`s. */
  before(step: number, around?: { pause(): Promise<void>; resume(): Promise<void> }): Promise<void>;
}

/** `said` tells the run's process that the script stopped before a step. */
export function holds(said: (step: number) => void = () => {}): Holds {
  let wanted = false;
  let go: (() => void) | undefined;
  return {
    input(line) {
      if (line === "hold") wanted = true;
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
      said(step);
      await this.wait();
      await around?.resume();
    },
  };
}
