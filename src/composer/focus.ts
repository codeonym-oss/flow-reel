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
  /** For each sample, the element a `zoom in` holds the camera on, in video pixels, cut to the picture, or null (GH-310). */
  held: ([x: number, y: number, width: number, height: number] | null)[];
}

/** The focus track of a video drawn with these polish options. */
export function focusTrack(events: Parameters<typeof planPolish>[0], options: PolishOptions): Focus {
  const plan = planPolish(events, options);
  const [width, height] = options.viewport;
  const durationMs = options.frames * 1000 / options.fps;
  const points: Focus["points"] = [];
  const held: Focus["held"] = [];
  const inside = (n: number, most: number) => Math.round(Math.min(most, Math.max(0, n)));
  for (let t = 0; t < durationMs; t += FOCUS_EVERY_MS) {
    const frame = plan.frame(Math.floor(t * options.fps / 1000));
    points.push(frame.hidden ? null : [inside(frame.cursor[0], width), inside(frame.cursor[1], height)]);
    const box = "subject" in frame ? frame.subject : undefined;
    if (!box) { held.push(null); continue; }
    const [left, top] = [inside(box[0], width), inside(box[1], height)];
    held.push([left, top, inside(box[0] + box[2], width) - left, inside(box[1] + box[3], height) - top]);
  }
  return { version: 1, size: [width, height], everyMs: FOCUS_EVERY_MS, points, held };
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
  if (!Array.isArray(v.held) || v.held.length !== (Array.isArray(v.points) ? v.points.length : -1)
    || !v.held.every((b) => b === null || (Array.isArray(b) && b.length === 4 && b.every(Number.isFinite)))) {
    errors.push("held must be a list of [x, y, width, height] or null, one for each point");
  }
  return errors;
}
