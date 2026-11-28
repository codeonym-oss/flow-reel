// What the app showed as a step failed (GH-170, story decision 003): the page's picture, the step and the script's line,
// the target the step looked for, and the elements of its role. A failed record or check leaves it in `failed/`.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Session } from "./ports.ts";
import type { FailedPage } from "./schema/failed.ts";
import { FAILED_DIR, FAILED_FILE, FAILED_PICTURE } from "./schema/files.ts";
import { StepFailed } from "./steps.ts";

/** Keeps what the app shows, in `<out>/failed/`; a page that can't be read is said, never fails the failure. */
export async function keepFailed(error: unknown, session: Session, out: string, script: string, viewport: [number, number]): Promise<void> {
  try {
    const { picture, target, elements } = await session.showing();
    const dir = join(out, FAILED_DIR);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, FAILED_PICTURE), picture);
    const failed: FailedPage = { version: 1, script, ...(error instanceof StepFailed ? { step: error.step } : {}),
      ...(target ? { target } : {}), elements, viewport, message: (error as Error).message };
    writeFileSync(join(dir, FAILED_FILE), `${JSON.stringify(failed, null, 2)}\n`);
  } catch (kept) {
    console.warn(`flow-reel: what the app showed couldn't be kept: ${(kept as Error).message}`);
  }
}
