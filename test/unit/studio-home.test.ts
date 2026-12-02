import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { RunView, ScriptsView, ScriptView, WorkspaceView } from "../../src/studio/api.ts";
import { seeHome } from "../../src/studio/seen.ts";
import { CLEAN_BYTES, happened, needs, trends } from "../../web/src/home.ts";

const ws = { id: "w", slug: "shop", title: "Shop", root: "/shop", scripts: "reels" };
const run = (id: string, script: string, state: RunView["state"], at: string, more: Partial<RunView> = {}): RunView =>
  ({ id, workspace: "w", script, startedAt: `2026-11-28T10:${at}:00Z`, state, finished: 0, files: true, bytes: 0, ...more });
const reel = { steps: 1, comments: 0, sounds: 0, effects: 0, cards: 0, ms: 1000, at: "2026-11-28T09:00:00Z", changed: false };
const script = (name: string, more: Partial<ScriptView> = {}): ScriptView => ({ name, path: `${name}.reel.ts`, runs: [], onSave: false, ...more });
const project = (bytes = 0): WorkspaceView => ({ id: "w", slug: "shop", title: "Shop", root: "/shop", missing: false, scripts: 3, runs: 0, last: [], bytes });

describe("Home", () => {
  it("lists what needs you, most urgent first, and drops it once its cause is gone", () => {
    const failed = run("shop/3", "a", "failed", "30", { why: "broke\nhere", endedAt: "2026-11-28T10:31:00Z" });
    const stopped = run("shop/2", "b", "stopped", "20", { resume: "render" });
    const reels: ScriptsView[] = [{ workspace: ws, scripts: [script("a", { reel, runs: [failed] }), script("b", { reel }),
      script("c", { reel: { ...reel, changed: true } })] }];
    const kinds = (list: ReturnType<typeof needs>) => list.map((need) => need.kind);
    expect(kinds(needs(reels, [failed, stopped], [project(CLEAN_BYTES)]))).toEqual(["failed", "stopped", "changed", "clean"]);
    // A held run waits for a person: first (GH-221).
    expect(kinds(needs(reels, [failed, stopped, run("shop/6", "c", "held", "60")], [])).slice(0, 2)).toEqual(["held", "failed"]);
    const fixed = run("shop/4", "a", "done", "40");
    const later: ScriptsView[] = [{ workspace: ws, scripts: [script("a", { reel, runs: [fixed, failed] }), script("b", { reel }), script("c", { reel })] }];
    expect(kinds(needs(later, [failed, stopped, fixed, run("shop/5", "b", "done", "50")], [project(CLEAN_BYTES - 1)]))).toEqual([]);
  });

  it("says what happened, newest first, and what is new since Home was last seen", () => {
    const runs = [run("shop/1", "a", "done", "00", { endedAt: "2026-11-28T10:05:00Z" }), run("shop/2", "a", "running", "10")];
    expect(happened(runs, "2026-11-28T10:01:00Z").map(({ run, what, fresh }) => `${run.id} ${what} ${fresh}`))
      .toEqual(["shop/2 started true", "shop/1 ended true", "shop/1 started false"]);
    expect(happened(runs, undefined).every(({ fresh }) => !fresh)).toBe(true);
  });

  it("counts runs per day and the median time to a reel over 14 days", () => {
    const now = new Date("2026-11-28T12:00:00");
    const runs = [run("shop/1", "a", "done", "00", { endedAt: "2026-11-28T10:01:00Z" }), run("shop/2", "a", "done", "10", { endedAt: "2026-11-28T10:13:00Z" }),
      run("shop/3", "a", "failed", "20"), { ...run("shop/0", "a", "done", "00"), startedAt: "2026-10-01T10:00:00Z" }];
    const t = trends([], runs, now);
    expect(t.perDay).toHaveLength(14);
    expect(t.perDay.at(-1)).toBe(3);
    expect(t.medianSeconds).toBe(120);
  });

  it("remembers when it was last seen, in the data folder", () => {
    const data = join(mkdtempSync(join(tmpdir(), "seen-")), "data");
    expect(seeHome(data, new Date("2026-11-28T10:00:00Z"))).toEqual({});
    expect(seeHome(data, new Date("2026-11-28T11:00:00Z"))).toEqual({ home: "2026-11-28T10:00:00.000Z" });
  });
});
