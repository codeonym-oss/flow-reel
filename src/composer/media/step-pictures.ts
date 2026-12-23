// One small picture per step, cut from the capture once the recording has passed its checks (GH-139 decision 003).
import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { STEP_PICTURES_DIR, stepPictureFile } from "../schema/files.ts";
import type { TranscriptStep } from "../schema/transcript.ts";

export const STEP_PICTURE_WIDTH = 320;
const INTO_MS = 500;

/** The capture frame of each step: the end of its action, or 0.5 s in when the action is shorter, never past its end. */
export function stepFrames(steps: readonly TranscriptStep[], cutMs: number, fps: number, frames: number): number[] {
  return steps.map((step) => {
    const ms = Math.min(step.endMs, Math.max(step.actionEndMs, step.startMs + INTO_MS));
    return Math.min(frames - 1, Math.max(0, Math.round(((cutMs + ms) * fps) / 1000)));
  });
}

/** Writes `steps/000.jpg`… into `out`; steps on the same picture share it. */
export function cutStepPictures(file: (n: number) => string, frames: readonly number[], out: string): void {
  if (!frames.length) return;
  const dir = join(out, STEP_PICTURES_DIR);
  mkdirSync(dir, { recursive: true });
  const cut = new Map<string, string>();
  frames.forEach((frame, index) => {
    const from = file(frame), to = join(dir, stepPictureFile(index)), same = cut.get(from);
    if (same) return copyFileSync(same, to);
    const r = spawnSync("ffmpeg", ["-hide_banner", "-nostdin", "-y", "-v", "error", "-i", from,
      "-vf", `scale=${STEP_PICTURE_WIDTH}:-2:flags=area`, "-q:v", "5", to], { encoding: "utf8" });
    if (r.status !== 0) throw new Error(`cutting the step pictures failed: ${r.stderr || r.error?.message}`);
    cut.set(from, to);
  });
}
