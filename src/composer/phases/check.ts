// A check's only phase (GH-168 decision 002): replays a script's steps in the app as record does, on the composer's
// display, with no marker, no capture and no step pictures, and writes each step's times. It runs in the composer's
// container.
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { checkBrandFiles } from "../cards/brand.ts";
import { keepFailed } from "../failed.ts";
import { startDisplay } from "../media/display.ts";
import type { Integration } from "../ports.ts";
import type { Report } from "../progress.ts";
import type { ComposerEvent } from "../schema/events.ts";
import { STEPS_FILE } from "../schema/files.ts";
import { stepTimer } from "../steps.ts";
import type { Holds } from "../holds.ts";
import { type RecordJob, stageOf } from "./record.ts";

/** What a check leaves: the steps that worked, timed from the script's start. */
export interface CheckedSteps {
  version: 1;
  script: string;
  steps: { comment?: string; startMs: number; endMs: number }[];
}

export async function check({ scriptsDir, script: path, brand, out }: RecordJob, integration: Integration, report: Report, holds?: Holds,
  unattended = false): Promise<void> {
  const file = join(scriptsDir, path);
  const script = await integration.load(file);
  checkBrandFiles(scriptsDir, brand);
  const display = await startDisplay(script.viewport);
  const started = performance.now();
  const clock = { now: () => performance.now() - started };
  const events: ComposerEvent[] = [];
  // A check has no capture: a hold only waits (GH-222 decision 002).
  const timer = stepTimer({ clock, idle: () => session.idle(), opened: ({ startMs, ...step }) => report({ type: "step", ...step, t: Math.round(startMs) }),
    gate: holds && ((index) => holds.before(index)) });
  let session!: Awaited<ReturnType<typeof script.open>>;
  try {
    session = await script.open();
    try {
      await session.run(stageOf({ clock, events, timer, scriptsDir, dir: dirname(file), brand, holds, unattended }));
      await timer.finish();
    } catch (error) {
      await keepFailed(error, session, out, path, script.viewport);
      throw error;
    } finally { await session.close(); }
  } finally {
    display.kill();
  }
  const checked: CheckedSteps = { version: 1, script: path,
    steps: timer.steps.map(({ comment, startMs, endMs }) => ({ ...(comment === undefined ? {} : { comment }), startMs: Math.round(startMs), endMs: Math.round(endMs) })) };
  writeFileSync(join(out, STEPS_FILE), `${JSON.stringify(checked, null, 2)}\n`);
}
