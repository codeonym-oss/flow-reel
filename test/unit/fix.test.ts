// A fix to try for a step that failed in the app (GH-171).
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { fixFor, isAppBug, markAppBug, nameIn } from "../../src/host/fix.ts";
import { readRunIn } from "../../src/host/run-folder.ts";
import { folder, project, startRun } from "./runs.ts";

const SCRIPT = `import { script } from "flow-reel";
export default script({ url: "http://localhost:4173/", viewport: [960, 540] }, async ({ page, comment }) => {
  comment("Save the view.");
  await page.getByRole("button", { name: "Save view" }).click();
});
`;
const TARGET = "getByRole('button', { name: 'Save view' })";
const box = (x: number, y: number) => ({ x, y, width: 80, height: 30 });

/** A run whose check failed at line 4, with the page holding `elements`, and a reel whose run clicked at (40, 115). */
async function failed(elements: { name: string; box: ReturnType<typeof box> }[], { reel = true, comment = "Save the view." } = {}) {
  const root = project();
  writeFileSync(join(root, "reels/a.reel.ts"), SCRIPT);
  const run = await startRun(folder(), root, "check");
  mkdirSync(join(run.dir, "failed"));
  writeFileSync(join(run.dir, "failed/page.jpg"), "jpeg");
  writeFileSync(join(run.dir, "failed/failed.json"), JSON.stringify({ version: 1, script: "a.reel.ts", step: { index: 0, comment, line: 4 },
    target: TARGET, elements, viewport: [960, 540], message: "gone" }));
  if (reel) {
    const dir = readRunIn(run.dir)!.request.reel;
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "events.json"), JSON.stringify({ version: 6, events: [{ t: 1, type: "click", at: [40, 115], button: "left", target: TARGET, bounds: box(0, 100) }] }));
  }
  return run.dir;
}

describe("a fix to try", () => {
  it("names the element now where the reel's run acted, and the line before and after", async () => {
    const run = await failed([{ name: "Settings", box: box(0, 0) }, { name: "Keep this view", box: box(0, 100) }]);
    expect(fixFor(run)).toEqual({ script: "a.reel.ts", line: 4, was: "Save view", now: "Keep this view", by: "place",
      before: '  await page.getByRole("button", { name: "Save view" }).click();',
      after: '  await page.getByRole("button", { name: "Keep this view" }).click();' });
  });

  it("else the nearest name, and says the step's comment names the old label", async () => {
    const run = await failed([{ name: "Settings", box: box(0, 0) }, { name: "Save views", box: box(300, 300) }],
      { reel: false, comment: "Click Save view." });
    expect(fixFor(run)).toMatchObject({ now: "Save views", by: "name", comment: true });
  });

  it("proposes none with no reel and no name near", async () => {
    expect(fixFor(await failed([{ name: "Settings", box: box(0, 0) }], { reel: false }))).toBeUndefined();
  });

  it("reads a locator's name", () => {
    expect(nameIn(TARGET)).toBe("Save view");
    expect(nameIn("getByRole('button', { name: 'Don\\'t' })")).toBe("Don't");
    expect(nameIn("locator('#save')")).toBeUndefined();
  });

  it("keeps the person's word that it is a bug in the app", async () => {
    const run = await failed([]);
    expect(isAppBug(run)).toBe(false);
    markAppBug(run);
    expect(isAppBug(run)).toBe(true);
  });
});
