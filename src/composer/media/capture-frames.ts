// The capture's pictures: one file for each frame that differs from the one before, named by its number (film.ts).
import { readdirSync, rmSync } from "node:fs";
import { join } from "node:path";

export interface CaptureFrames {
  /** The file showing the capture's frame `n`. */
  file(n: number): string;
}

const numbersIn = (dir: string) => readdirSync(dir).map((name) => Number.parseInt(name, 10)).sort((a, b) => a - b);

/** Deletes the pictures no longer shown at frame `n` or after it. */
export function forgetBefore(dir: string, n: number): void {
  const before = numbersIn(dir).filter((number) => number <= n);
  for (const number of before.slice(0, -1)) rmSync(join(dir, `${number}.jpg`));
}

export function captureFrames(dir: string): CaptureFrames {
  const numbers = numbersIn(dir);
  if (!numbers.length) throw new Error(`the capture has no pictures: ${dir}`);
  return { file(n) {
    // The last number at or before n.
    let low = 0, high = numbers.length;
    while (low < high) { const mid = (low + high) >> 1; if (numbers[mid] <= n) low = mid + 1; else high = mid; }
    return join(dir, `${numbers[Math.max(0, low - 1)]}.jpg`);
  } };
}
