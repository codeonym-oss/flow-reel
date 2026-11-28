// Checks on a schedule (GH-172).
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { rememberWorkspace } from "../../src/host/data.ts";
import { appUrl, checkWorkspace, readScheduled, slotOf } from "../../src/studio/schedule.ts";
import { findWorkspace } from "../../src/workspace/workspace.ts";
import { checkSummary, checkWords } from "../../web/src/home.ts";
import type { RunView, WorkspaceView } from "../../src/studio/api.ts";
import { CONFIG, folder, project } from "./runs.ts";

describe("the schedule", () => {
  const at = (iso: string) => new Date(iso);
  it("is due in the minute it says, every night, on Mondays, or never", () => {
    expect(slotOf({ every: "night", at: "02:00" }, at("2026-11-28T02:00:40"))).toBe("2026-11-28 02:00");
    expect(slotOf({ every: "night", at: "02:00" }, at("2026-11-28T02:01:00"))).toBeUndefined();
    expect(slotOf({ every: "week", at: "02:00" }, at("2026-11-28T02:00:00"))).toBeUndefined();
    expect(slotOf({ every: "week", at: "02:00" }, at("2026-11-30T02:00:00"))).toBe("2026-11-30 02:00");
    expect(slotOf({ every: "never", at: "02:00" }, at("2026-11-28T02:00:00"))).toBeUndefined();
  });

  it("finds a script's app", () => {
    expect(appUrl('export default script({ url: "http://localhost:4173/", viewport: [960, 540] }, …')).toBe("http://localhost:4173/");
    expect(appUrl("script({ url: APP }, …")).toBeUndefined();
  });

  it("checks each reel whose app answers, skips the others, and keeps what it did", async () => {
    const [data, root] = [folder(), project()];
    writeFileSync(join(root, "reels/a.reel.ts"), 'script({ url: "http://up.test/" })');
    writeFileSync(join(root, "reels/b.reel.ts"), 'script({ url: "http://down.test/" })');
    writeFileSync(join(root, "reels/c.reel.ts"), 'script({ url: "http://up.test/" })');
    for (const name of ["a", "b"]) mkdirSync(join(root, `reels/out/${name}.reel`), { recursive: true });
    rememberWorkspace(data, findWorkspace(root));
    const started: string[] = [];
    const done = await checkWorkspace(data, CONFIG.workspace.id, root, async (file) => { started.push(file); return { id: `shop/${started.length}` }; },
      async (url) => url === "http://up.test/", new Date("2026-11-28T02:00:00Z"));
    expect(started).toEqual([join(root, "reels/a.reel.ts")]);
    expect(done).toEqual({ version: 1, at: "2026-11-28T02:00:00.000Z", runs: [{ script: "a", run: "shop/1" }],
      skipped: [{ script: "b", why: "http://down.test/ didn't answer" }] });
    expect(readScheduled(data, CONFIG.workspace.id)).toEqual(done);
  });
});

describe("Home's last checks", () => {
  const run = (id: string, state: RunView["state"]): RunView => ({ id, workspace: "w", script: "x", startedAt: "", state, finished: 0, files: true, bytes: 0, kind: "check" });
  const workspace = { checked: { version: 1, at: "2026-11-28T02:00:00Z", skipped: [{ script: "d", why: "down" }],
    runs: [{ script: "a", run: "s/1" }, { script: "b", run: "s/2" }, { script: "c", run: "s/3" }] } } as unknown as WorkspaceView;
  it("says how many still work and which don't", () => {
    const summary = checkSummary(workspace, [run("s/1", "done"), run("s/2", "failed"), run("s/3", "done")])!;
    expect(checkWords(summary)).toBe("2 of 3 still work, b doesn't · skipped d: the app didn't answer");
    expect(checkWords(checkSummary(workspace, [run("s/1", "running")])!)).toBe("1 still checking · skipped d: the app didn't answer");
  });
});
