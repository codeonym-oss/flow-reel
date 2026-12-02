import { expect, it } from "vitest";
import { FOCUS_EVERY_MS, focusTrack, validateFocus } from "../../src/composer/focus.ts";
import type { ComposerEvent } from "../../src/composer/schema/events.ts";

const options = { viewport: [1920, 1080] as [number, number], source: [1920, 1080] as [number, number], fps: 30, frames: 120, autoZoom: false };

it("samples the pointer's point in the video every 100 ms, and nothing over a card (GH-293)", () => {
  const events: ComposerEvent[] = [{ t: 0, type: "move", from: [100, 200], to: [1700, 900], durationMs: 1000, easing: "easeInOutCubic" }];
  const focus = focusTrack(events, { ...options, cardSpans: [{ startMs: 3000, endMs: 4000 }] });
  expect(focus).toMatchObject({ version: 1, size: [1920, 1080], everyMs: FOCUS_EVERY_MS });
  expect(focus.points).toHaveLength(40);
  expect(focus.points[0]).toEqual([100, 200]);
  expect(focus.points[15]).toEqual([1700, 900]);
  expect(focus.points.slice(30)).toEqual(Array(10).fill(null));
  expect(validateFocus(JSON.parse(JSON.stringify(focus)))).toEqual([]);
});

it("follows the pointer through a zoom, in the zoomed picture's pixels", () => {
  const events: ComposerEvent[] = [
    { t: 0, type: "move", from: [960, 540], to: [1500, 300], durationMs: 300, easing: "easeInOutCubic" },
    { t: 300, type: "zoom", zoom: "in", at: [1500, 300], scale: 2, ms: 400 },
  ];
  const points = focusTrack(events, options).points.filter((p) => p !== null);
  // Zoomed in on the pointer, it is drawn away from where it is on the page.
  expect(points.at(-1)).not.toEqual([1500, 300]);
  for (const [x, y] of points) {
    expect(x).toBeGreaterThanOrEqual(0); expect(x).toBeLessThanOrEqual(1920);
    expect(y).toBeGreaterThanOrEqual(0); expect(y).toBeLessThanOrEqual(1080);
  }
});

it("says which element a zoom in holds the camera on, in the picture's pixels, until it lets go (GH-310)", () => {
  const events: ComposerEvent[] = [
    { t: 0, type: "zoom", zoom: "in", at: [543, 163], bounds: { x: 284, y: 105, width: 519, height: 116 }, scale: 4 / 3, ms: 600 },
    { t: 2000, type: "zoom", zoom: "out", ms: 600 },
  ];
  const { held } = focusTrack(events, options);
  expect(held).toHaveLength(40);
  // Once the camera is there, the element is drawn 4/3 as large.
  const [x, y, width, height] = held[10]!;
  expect(width).toBeCloseTo(519 * 4 / 3, -1);
  expect(height).toBeCloseTo(116 * 4 / 3, -1);
  expect(x).toBeGreaterThanOrEqual(0);
  expect(y).toBeGreaterThanOrEqual(0);
  expect(held.slice(20)).toEqual(Array(20).fill(null));
});

it("refuses a track that isn't one", () => {
  expect(validateFocus(null)).toEqual(["focus must be an object"]);
  expect(validateFocus({ version: 2, size: [0, 1], everyMs: 0, points: [[1]] })).toHaveLength(5);
  expect(validateFocus({ version: 1, size: [10, 10], everyMs: 100, points: [[1, 2]], held: [] }))
    .toEqual(["held must be a list of [x, y, width, height] or null, one for each point"]);
});
