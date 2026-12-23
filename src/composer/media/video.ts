// What a finished video's header says.
import { execFileSync, spawnSync } from "node:child_process";

export function durationMs(file: string): number {
  const r = spawnSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file], {
    encoding: "utf8",
  });
  const seconds = Number(r.stdout?.trim());
  if (r.status !== 0 || !r.stdout?.trim() || !Number.isFinite(seconds)) {
    throw new Error(`reading the duration of ${file} failed: ${r.error?.message ?? r.stderr}`);
  }
  return Math.round(seconds * 1000);
}

/** The frame count an MP4's header records: ffmpeg writes one entry per frame, so nothing needs decoding. */
export function videoFrames(file: string): number {
  const result = execFileSync("ffprobe", ["-v", "error", "-select_streams", "v:0",
    "-show_entries", "stream=nb_frames", "-of", "csv=p=0", file], { encoding: "utf8" });
  const frames = Number(result.trim());
  if (!Number.isInteger(frames) || frames <= 0) throw new Error(`invalid frame count in ${file}`);
  return frames;
}
