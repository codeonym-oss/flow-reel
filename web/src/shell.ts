// What the top bar's pill shows (GH-153 decision 002): the run going on in the chosen project, and how many wait.
import type { RunView } from "../../src/studio/api.ts";

export interface Going { run: RunView; waiting: number }

/** The oldest run going on, in this workspace or in all; undefined when none is. Runs waiting their turn are counted. */
export function going(runs: RunView[], workspace?: string): Going | undefined {
  const mine = runs.filter((run) => !workspace || run.workspace === workspace);
  const waits = (run: RunView) => run.state === "queued" || !!run.waiting;
  const on = mine.filter((run) => (run.state === "running" || run.state === "held") && !run.waiting)
    .sort((a, b) => Date.parse(a.startedAt) - Date.parse(b.startedAt));
  const first = on[0] ?? mine.filter(waits).sort((a, b) => Date.parse(a.startedAt) - Date.parse(b.startedAt))[0];
  if (!first) return undefined;
  return { run: first, waiting: mine.filter((run) => run !== first && waits(run)).length };
}
