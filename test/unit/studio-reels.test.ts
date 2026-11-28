import { describe, expect, it } from "vitest";
import type { RunView, ScriptView, ScriptsView } from "../../src/studio/api.ts";
import { groupReels } from "../../web/src/reels.ts";

const workspace = { id: "w", slug: "shop", title: "Shop", root: "/shop", scripts: "reels" };
const reel = (at: string, changed = false) => ({ steps: 1, comments: 0, sounds: 0, effects: 0, cards: 0, ms: 1000, at, changed });
const run = (state: RunView["state"], startedAt: string, why?: string): RunView =>
  ({ id: "shop/1", workspace: "w", script: "x", startedAt, state, finished: 0, files: true, bytes: 0, ...(why ? { why } : {}) });
const script = (name: string, more: Partial<ScriptView> = {}): ScriptView => ({ name, path: `${name}.reel.ts`, runs: [], onSave: false, ...more });
const names = (items: { script: ScriptView }[]) => items.map(({ script }) => script.name);

describe("the Reels page's groups", () => {
  it("puts failed runs and changed scripts first, the others newest first, and scripts without a reel last", () => {
    const views: ScriptsView[] = [{ workspace, scripts: [
      script("old", { reel: reel("2026-11-01T00:00:00Z") }),
      script("new", { reel: reel("2026-11-20T00:00:00Z") }),
      script("edited", { reel: reel("2026-11-10T00:00:00Z", true) }),
      script("broken", { reel: reel("2026-11-02T00:00:00Z"), runs: [run("failed", "2026-11-25T00:00:00Z", "page.goto: refused\nmore")] }),
      script("zeta"), script("alpha"),
    ] }];
    const { needYou, others, noReel } = groupReels(views);
    expect(names(needYou)).toEqual(["broken", "edited"]);
    expect(needYou.map(({ why }) => why)).toEqual([{ failed: "page.goto: refused" }, "changed"]);
    expect(names(others)).toEqual(["new", "old"]);
    expect(names(noReel)).toEqual(["alpha", "zeta"]);
  });

  it("doesn't ask for a changed script that is being composed again", () => {
    const views = [{ workspace, scripts: [script("a", { reel: reel("2026-11-01T00:00:00Z", true), runs: [run("running", "2026-11-28T00:00:00Z")] })] }];
    expect(names(groupReels(views).others)).toEqual(["a"]);
  });
});
