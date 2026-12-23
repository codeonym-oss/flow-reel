import { describe, expect, it } from "vitest";
import type { RunView, ScriptView, ScriptsView } from "../../src/studio/api.ts";
import { checkedAt, filterReels, groupItems, groupReels, stateOf } from "../../web/src/reels.ts";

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

describe("a reel's state from its checks (GH-169)", () => {
  const now = Date.parse("2026-11-28T12:00:00Z");
  const check = (state: RunView["state"], startedAt: string, why?: string): RunView =>
    ({ ...run(state, startedAt, why), kind: "check", ...(state === "done" ? { endedAt: startedAt } : {}) });
  const made = reel("2026-11-25T00:00:00Z");

  it("is current for 7 days after its reel, then not checked", () => {
    expect(stateOf(script("a", { reel: made }), now)).toBe("current");
    expect(stateOf(script("a", { reel: reel("2026-11-20T00:00:00Z") }), now)).toBe("unchecked");
    expect(checkedAt(script("a", { reel: made }))).toBe(made.at);
  });

  it("stays current while its checks work", () => {
    const old = script("a", { reel: reel("2026-11-01T00:00:00Z"), check: check("done", "2026-11-27T02:00:00Z") });
    expect(stateOf(old, now)).toBe("current");
    expect(checkedAt(old)).toBe("2026-11-27T02:00:00Z");
  });

  it("says the app changed when its last check after the reel failed, and needs you", () => {
    const broken = script("a", { reel: made, check: check("failed", "2026-11-27T02:00:00Z", "step 2 (\"Save it.\") failed: timeout\nmore") });
    expect(stateOf(broken, now)).toMatchObject({ app: "step 2 (\"Save it.\") failed: timeout" });
    expect(names(groupReels([{ workspace, scripts: [broken] }], now).needYou)).toEqual(["a"]);
  });

  it("forgets a check from before its reel, and a check doesn't count as a failed compose", () => {
    expect(stateOf(script("a", { reel: made, check: check("failed", "2026-11-24T00:00:00Z", "gone") }), now)).toBe("current");
    expect(stateOf(script("a", { reel: made, runs: [run("done", "2026-11-25T00:00:00Z")] }), now)).toBe("current");
  });

  it("forgets a failed check the person called a bug in the app (GH-171)", () => {
    const bug = { ...check("failed", "2026-11-27T02:00:00Z", "gone"), appBug: true as const };
    expect(stateOf(script("a", { reel: made, check: bug }), now)).toBe("current");
  });

  it("a changed script or a failed compose wins over its checks", () => {
    const failing = check("failed", "2026-11-27T00:00:00Z", "gone");
    expect(stateOf(script("a", { reel: reel("2026-11-25T00:00:00Z", true), check: failing }), now)).toBe("changed");
    expect(stateOf(script("a", { reel: made, check: failing, runs: [run("failed", "2026-11-28T00:00:00Z", "no")] }), now)).toEqual({ failed: "no" });
  });
});

describe("the Reels page's filters", () => {
  const items = (() => {
    const { needYou, others, noReel } = groupReels([{ workspace, scripts: [
      script("cards/chart", { reel: { ...reel("2026-11-20T00:00:00Z"), ms: 9000 } }), script("cards/code", { reel: reel("2026-11-01T00:00:00Z", true) }),
      script("tour/tour", { reel: { ...reel("2026-11-10T00:00:00Z"), ms: 5000 } }), script("draft")] }]);
    return [...needYou, ...others, ...noReel];
  })();

  it("finds by name and workspace, keeps one state or all that need a person, and sorts", () => {
    expect(names(filterReels(items, { text: "CARDS" }))).toEqual(["cards/chart", "cards/code"]);
    expect(names(filterReels(items, { text: "shop", sort: "longest" })).slice(0, 2)).toEqual(["cards/chart", "tour/tour"]);
    expect(names(filterReels(items, { state: "changed" }))).toEqual(["cards/code"]);
    expect(names(filterReels(items, { state: "need" }))).toEqual(["cards/code"]);
    expect(names(filterReels(items, { state: "none" }))).toEqual(["draft"]);
  });

  it("groups by state, what needs a person first, or by folder, where a folder that only holds its script is none", () => {
    expect(groupItems(filterReels(items, {}), "state").map(({ key, items }) => [key, items.length])).toEqual([["changed", 1], ["unchecked", 2], ["none", 1]]);
    expect(groupItems(filterReels(items, { sort: "name" }), "folder").find(({ title }) => title === "cards")?.items).toHaveLength(2);
    expect(groupItems(items, "none")).toMatchObject([{ items }]);
  });
});
