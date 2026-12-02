// What the Runs page shows (GH-157), apart from how: the history by how runs ended, and where a run's time goes.
import type { RunView, TurnView } from "../../src/studio/api.ts";
import { isGoing } from "./data.ts";

export const ENDINGS = { all: "All", done: "Done", failed: "Failed", resumable: "Can go on", cancelled: "Cancelled" } as const;
export type Ending = keyof typeof ENDINGS;

/** The runs that ended, newest first, that ended this way. */
export function history(runs: RunView[], ending: Ending): RunView[] {
  return runs.filter((run) => !isGoing(run) && (ending === "all" || (ending === "resumable" ? !!run.resume : run.state === ending)))
    .sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt));
}

export interface TimeSpent { phase: string; turns: number; seconds: number; waited: number }

/** Each heavy phase's turns that ended: how many, how long one took and how long a run waited for it, on average. */
export function timeSpent(turns: TurnView[]): TimeSpent[] {
  const phases = [...new Set(turns.map(({ phase }) => phase))];
  const average = (list: TurnView[]) => list.length ? list.reduce((sum, { from, to }) => sum + (Date.parse(to!) - Date.parse(from)), 0) / list.length / 1000 : 0;
  return phases.map((phase) => {
    const ended = turns.filter((turn) => turn.phase === phase && turn.to);
    const done = ended.filter(({ kind }) => kind === "turn");
    return { phase, turns: done.length, seconds: average(done), waited: average(ended.filter(({ kind }) => kind === "wait")) };
  }).filter(({ turns }) => turns > 0);
}
