import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { RunView, ScriptsView, ScriptView, WorkspaceView } from "../../src/studio/api.ts";
import { seeHome } from "../../src/studio/seen.ts";
import { CLEAN_BYTES, groupNeeds, happened, needs } from "../../web/src/home.ts";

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

  it("asks once for one cause: reels whose app didn't answer are one thing to do, a run that waits is always its own", () => {
    const refused = (path: string) => `step 1 ("Open ${path}") failed: page.goto: net::ERR_CONNECTION_REFUSED at http://localhost:4173/${path}`;
    const check = (id: string, name: string, why: string) => run(id, name, "failed", "30", { kind: "check", why, endedAt: "2026-11-28T10:31:00Z" });
    const reels: ScriptsView[] = [{ workspace: ws, scripts: [script("a", { reel, check: check("shop/3", "a", refused("a")) }),
      script("b", { reel, check: check("shop/4", "b", refused("b")) }), script("c", { reel, check: check("shop/5", "c", 'step 2 ("Save.") failed: no button "Save"') })] }];
    const held = [run("shop/6", "x", "held", "40"), run("shop/7", "y", "held", "41")];
    expect(groupNeeds(needs(reels, held, [])).map(({ kind, cause, needs }) => [kind, cause, needs.length])).toEqual([
      ["held", "Waits for you", 1], ["held", "Waits for you", 1], ["app", "The app didn't answer at http://localhost:4173", 2], ["app", 'no button "Save"', 1]]);
  });

  it("remembers when it was last seen, in the data folder", () => {
    const data = join(mkdtempSync(join(tmpdir(), "seen-")), "data");
    expect(seeHome(data, new Date("2026-11-28T10:00:00Z"))).toEqual({});
    expect(seeHome(data, new Date("2026-11-28T11:00:00Z"))).toEqual({ home: "2026-11-28T10:00:00.000Z" });
  });
});
