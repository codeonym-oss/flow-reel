import { describe, expect, it } from "vitest";
import type { RunView } from "../../src/studio/api.ts";
import { going } from "../../web/src/shell.ts";

const run = (id: string, state: RunView["state"], at: string, more: Partial<RunView> = {}): RunView =>
  ({ id, workspace: "orbit", script: id, startedAt: `2026-11-28T10:${at}:00Z`, state, finished: 0, files: true, bytes: 0, ...more });

describe("the running run's pill", () => {
  it("shows nothing when no run goes on", () => {
    expect(going([run("a/1", "done", "00"), run("a/2", "failed", "01")])).toBeUndefined();
  });

  it("shows the oldest run going on, and counts the ones waiting", () => {
    const runs = [run("a/3", "running", "05"), run("a/2", "running", "02"), run("a/4", "queued", "06"),
      run("a/5", "running", "07", { waiting: { phase: "record", behind: "a/2" } })];
    expect(going(runs)).toEqual({ run: runs[1], waiting: 2 });
  });

  it("shows a waiting run when none has its turn", () => {
    const runs = [run("a/1", "queued", "01"), run("a/2", "queued", "02")];
    expect(going(runs)).toEqual({ run: runs[0], waiting: 1 });
  });

  it("ignores the other projects' runs", () => {
    const runs = [run("a/1", "running", "01"), run("b/1", "running", "00", { workspace: "billing" })];
    expect(going(runs, "orbit")?.run.id).toBe("a/1");
    expect(going(runs, "docs")).toBeUndefined();
  });
});
