import { describe, expect, it } from "vitest";
import type { RunView, TurnView } from "../../src/studio/api.ts";
import { busiest, filterRuns, groupRuns, history, median, perDay, timeSpent } from "../../web/src/runs.ts";

const run = (id: string, state: RunView["state"], at: string, more: Partial<RunView> = {}): RunView =>
  ({ id, workspace: "w", script: "a", startedAt: `2026-11-28T10:${at}:00Z`, state, finished: 0, files: true, bytes: 0, ...more });
const turn = (phase: string, kind: TurnView["kind"], from: string, to?: string): TurnView =>
  ({ run: "shop/1", workspace: "w", phase, kind, from: `2026-11-28T10:${from}Z`, ...(to ? { to: `2026-11-28T10:${to}Z` } : {}), state: "running" });

describe("the Runs page", () => {
  it("lists the runs that ended, newest first, by how they ended", () => {
    const runs = [run("shop/1", "done", "00"), run("shop/2", "failed", "10", { resume: "render" }), run("shop/3", "running", "20"),
      run("shop/4", "cancelled", "15"), run("shop/5", "queued", "21")];
    const ids = (list: RunView[]) => list.map(({ id }) => id);
    expect(ids(history(runs, "all"))).toEqual(["shop/4", "shop/2", "shop/1"]);
    expect(ids(history(runs, "failed"))).toEqual(["shop/2"]);
    expect(ids(history(runs, "resumable"))).toEqual(["shop/2"]);
    expect(ids(history(runs, "cancelled"))).toEqual(["shop/4"]);
  });

  it("says how long each heavy phase takes and waits, from its turns that ended", () => {
    expect(timeSpent([turn("record", "turn", "00:00", "01:00"), turn("record", "turn", "02:00", "05:00"), turn("record", "wait", "01:00", "01:30"),
      turn("render", "turn", "05:00", "05:20"), turn("render", "turn", "06:00")])).toEqual([
      { phase: "record", turns: 2, seconds: 120, waited: 30 }, { phase: "render", turns: 1, seconds: 20, waited: 0 }]);
    expect(timeSpent([turn("voice", "turn", "00:00")])).toEqual([]);
  });

  it("filters by what it made, where it came from, when and by its text, and groups what is left", () => {
    const now = new Date("2026-11-28T12:00:00Z");
    const runs = [run("shop/1", "done", "00", { from: "studio" }), run("shop/2", "failed", "10", { kind: "check", from: "schedule", script: "b" }),
      run("shop/3", "done", "20", { kind: "gif" }), { ...run("shop/0", "done", "00"), startedAt: "2026-10-01T10:00:00Z" }];
    const ids = (list: RunView[]) => list.map(({ id }) => id);
    expect(ids(filterRuns(runs, { making: "check" }, now))).toEqual(["shop/2"]);
    expect(ids(filterRuns(runs, { making: "export" }, now))).toEqual(["shop/3"]);
    expect(ids(filterRuns(runs, { from: "studio" }, now))).toEqual(["shop/1"]);
    expect(ids(filterRuns(runs, { period: "week" }, now))).toEqual(["shop/3", "shop/2", "shop/1"]);
    expect(ids(filterRuns(runs, { text: "shop/2" }, now))).toEqual(["shop/2"]);
    expect(groupRuns(filterRuns(runs, {}, now), "script", new Map(), now).map(({ key, items }) => [key, items.length])).toEqual([["a", 3], ["b", 1]]);
    expect(groupRuns(filterRuns(runs, {}, now), "day", new Map(), now)).toHaveLength(2);
  });

  it("counts each day's runs by how they ended, the scripts that ran most, and the middle of some numbers", () => {
    const runs = [run("shop/1", "done", "00"), run("shop/2", "failed", "10"), run("shop/3", "cancelled", "20", { script: "b" }),
      { ...run("shop/0", "done", "00"), startedAt: "2026-10-01T10:00:00Z" }];
    const days = perDay(runs, 14, new Date("2026-11-28T12:00:00"));
    expect(days).toHaveLength(14);
    expect(days.at(-1)).toMatchObject({ done: 1, failed: 1, other: 1 });
    expect(days.slice(0, -1).every(({ done, failed, other }) => done + failed + other === 0)).toBe(true);
    expect(busiest(runs)[0]).toMatchObject({ script: "a", runs: 3, failed: 1 });
    expect([median([]), median([3, 1, 2]), median([60, 180])]).toEqual([undefined, 2, 120]);
  });
});
