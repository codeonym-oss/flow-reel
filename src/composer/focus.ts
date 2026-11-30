// The focus track (GH-293): where the camera looks in the finished video, so a crop made later (a vertical or square
// reel, GH-294) can follow it. Made from the same camera plan the render draws with.
import { planPolish, type PolishOptions } from "./polish.ts";

/** A sample every this many milliseconds. */
export const FOCUS_EVERY_MS = 100;

export interface Focus {
  version: 1;
  /** The video's size, in pixels. */
  size: [width: number, height: number];
  everyMs: number;
  /** For each sample from 0 ms, the point the camera follows in video pixels (the pointer), or null over a card. */
  points: ([x: number, y: number] | null)[];
}

/** The focus track of a video drawn with these polish options. */
export function focusTrack(events: Parameters<typeof planPolish>[0], options: PolishOptions): Focus {
  const plan = planPolish(events, options);
  const [width, height] = options.viewport;
  const durationMs = options.frames * 1000 / options.fps;
  const points: Focus["points"] = [];
  for (let t = 0; t < durationMs; t += FOCUS_EVERY_MS) {
    const { hidden, cursor } = plan.frame(Math.floor(t * options.fps / 1000));
    points.push(hidden ? null : [Math.round(Math.min(width, Math.max(0, cursor[0]))), Math.round(Math.min(height, Math.max(0, cursor[1])))]);
  }
  return { version: 1, size: [width, height], everyMs: FOCUS_EVERY_MS, points };
}

/** Checks a focus track read from a reel. */
export function validateFocus(value: unknown): string[] {
  const v = value as Partial<Focus> | null;
  if (typeof v !== "object" || v === null) return ["focus must be an object"];
  const errors: string[] = [];
  if (v.version !== 1) errors.push("version must be 1");
  const size = v.size;
  if (!Array.isArray(size) || size.length !== 2 || !size.every((n) => Number.isInteger(n) && n > 0)) errors.push("size must be [width, height]");
  if (!Number.isInteger(v.everyMs) || (v.everyMs as number) <= 0) errors.push("everyMs must be a whole number > 0");
  if (!Array.isArray(v.points) || !v.points.every((p) => p === null || (Array.isArray(p) && p.length === 2 && p.every(Number.isFinite)))) {
    errors.push("points must be a list of [x, y] or null");
  }
  return errors;
}
