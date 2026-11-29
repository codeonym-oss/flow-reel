// With no voice set, a compose makes a silent reel with captions, and says how to add a voice (GH-112 decision 003).
import { readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { afterAll, beforeAll, expect, it } from "vitest";
import type { Transcript } from "../../src/composer/schema/transcript.ts";
import { readingMs } from "../../src/composer/timeline.ts";
import { verifyReel } from "../../src/reel.ts";
import { startFixtureApp } from "./fixture-app.ts";
import { prepareImage } from "./image.ts";
import { compose, lastRun, makeProject } from "./project.ts";

const OUT = resolve("test/e2e/out/silent");
const COMMENT = "Type a name, then save the changes.";
let app: Awaited<ReturnType<typeof startFixtureApp>>;

beforeAll(async () => {
  prepareImage("composer");
  app = await startFixtureApp();
}, 900_000);
afterAll(() => app?.close());

it("composes a silent reel with captions, holding each comment long enough to read", async () => {
  const project = makeProject(OUT, { "demo.reel.ts": `import { script } from "flow-reel";
export default script({ url: "http://localhost:${app.port}/", viewport: [960, 540] }, async ({ page }) => {
  await page.getByRole("textbox", { name: "Name" }).comment(${JSON.stringify(COMMENT)}).fill("Ada");
});
` });
  const { reel, stderr } = await compose(project);
  expect(stderr).toContain("no voice is set: the reel is silent, with captions");
  expect(verifyReel(reel).errors).toEqual([]);
  const transcript: Transcript = JSON.parse(readFileSync(join(reel, "transcript.json"), "utf8"));
  expect(transcript.voice).toBeUndefined();
  const [step] = transcript.steps;
  expect(step).toMatchObject({ comment: COMMENT });
  expect(step.audio).toBeUndefined();
  expect(step.endMs - step.startMs).toBeGreaterThanOrEqual(readingMs(COMMENT));
  expect(readFileSync(join(reel, "captions.srt"), "utf8")).toContain(COMMENT);
  expect(readdirSync(reel)).not.toContain("audio");
  // Nothing was asked of a voice: no answers were kept.
  expect(readdirSync(lastRun(project))).not.toContain("spoken");
}, 600_000);
