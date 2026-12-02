import { describe, expect, it } from "vitest";
import type { RunView, TurnView } from "../../src/studio/api.ts";
import { history, timeSpent } from "../../web/src/runs.ts";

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
});
