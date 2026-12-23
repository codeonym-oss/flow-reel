// What the Runs page shows (GH-157), apart from how: the history by how runs ended, and where a run's time goes.
import type { RunView, TurnView } from "../../src/studio/api.ts";
import { dayOf, groupBy, isGoing } from "./data.ts";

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

/** What a run makes: a reel, a check of one, or an export. */
export type Making = "reel" | "check" | "export";
export const MAKINGS: Record<Making, string> = { reel: "Reels", check: "Checks", export: "Exports" };
export const making = (run: Pick<RunView, "kind">): Making => (!run.kind ? "reel" : run.kind === "check" ? "check" : "export");
export const FROM: Record<NonNullable<RunView["from"]>, string> = { terminal: "Terminal", studio: "Studio", save: "On save", schedule: "Schedule" };
export const PERIODS = { today: "Today", week: "Last 7 days", month: "Last 30 days", all: "Any time" } as const;
export type Period = keyof typeof PERIODS;
export type RunGroup = "day" | "script" | "workspace" | "none";
export const RUN_GROUPS: Record<RunGroup, string> = { day: "Day", script: "Script", workspace: "Workspace", none: "Nothing" };

const DAY = 86_400_000;
/** The first moment of a period, or of the last `days` days, today included. */
export function sinceOf(period: Period | number, now = new Date()): number {
  if (period === "all") return 0;
  const midnight = new Date(now); midnight.setHours(0, 0, 0, 0);
  const days = typeof period === "number" ? period : { today: 1, week: 7, month: 30 }[period];
  midnight.setDate(midnight.getDate() - days + 1);
  return midnight.getTime();
}

export interface RunFilter { text?: string; ending?: Ending; making?: string; from?: string; period?: Period }

/** The runs that ended and a filter leaves, newest first. */
export function filterRuns(runs: RunView[], { text = "", ending = "all", making: kind, from, period = "all" }: RunFilter, now = new Date()): RunView[] {
  const since = sinceOf(period, now), words = text.toLowerCase().split(/\s+/).filter(Boolean);
  return history(runs, ending).filter((run) => Date.parse(run.startedAt) >= since && (!kind || making(run) === kind) && (!from || run.from === from)
    && words.every((word) => `${run.id} ${run.script} ${run.why ?? ""}`.toLowerCase().includes(word)));
}

/** Runs under headings, the newest run's group first. */
export function groupRuns(runs: RunView[], by: RunGroup, titles: Map<string, string>, now = new Date()): { key: string; items: RunView[] }[] {
  if (by === "none") return runs.length ? [{ key: "", items: runs }] : [];
  return groupBy(runs, (run) => by === "day" ? dayOf(run.startedAt, now) : by === "script" ? run.script : titles.get(run.workspace) ?? run.workspace);
}

export interface DayRuns { at: number; done: number; failed: number; other: number }

/** The runs started each day of the last `days`, by how they ended, today last. */
export function perDay(runs: RunView[], days: number, now = new Date()): DayRuns[] {
  const starts = Array.from({ length: days }, (_, i) => { const at = new Date(now); at.setHours(0, 0, 0, 0); at.setDate(at.getDate() - (days - 1 - i)); return at.getTime(); });
  const all = starts.map((at): DayRuns => ({ at, done: 0, failed: 0, other: 0 }));
  for (const run of runs) {
    const at = Date.parse(run.startedAt), day = all.findLast((one) => one.at <= at);
    if (day && at < day.at + 1.5 * DAY) day[run.state === "done" ? "done" : run.state === "failed" ? "failed" : "other"]++;
  }
  return all;
}

export interface ScriptRuns { workspace: string; script: string; runs: number; failed: number; seconds: number }

/** The scripts that ran, the most runs first: how many, how many failed, and the time they took in all. */
export function busiest(runs: RunView[]): ScriptRuns[] {
  return groupBy(runs.filter((run) => !isGoing(run)), (run) => `${run.workspace}/${run.script}`).map(({ items }) => ({
    workspace: items[0]!.workspace, script: items[0]!.script, runs: items.length, failed: items.filter(({ state }) => state === "failed").length,
    seconds: items.reduce((sum, run) => sum + (run.endedAt ? (Date.parse(run.endedAt) - Date.parse(run.startedAt)) / 1000 : 0), 0),
  })).sort((a, b) => b.runs - a.runs || b.failed - a.failed);
}

/** The middle value; undefined of nothing. */
export function median(numbers: number[]): number | undefined {
  if (!numbers.length) return undefined;
  const sorted = [...numbers].sort((a, b) => a - b), middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle]! : (sorted[middle - 1]! + sorted[middle]!) / 2;
}
