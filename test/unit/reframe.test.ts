import { describe, expect, it } from "vitest";
import type { Focus } from "../../src/composer/focus.ts";
import { cardSpans, cropCommands, cropPath } from "../../src/composer/media/reframe.ts";

const track = (points: Focus["points"], held: Focus["held"] = points.map(() => null)): Focus =>
  ({ version: 1, size: [1920, 1080], everyMs: 100, points, held });

describe("the crop of a vertical or square reel (GH-294)", () => {
  it("is the full height and the shape's width, in the middle with no focus track", () => {
    const vertical = cropPath(undefined, [1920, 1080], "vertical", 30, 3);
    expect(vertical).toEqual({ width: 608, height: 1080, xs: [656, 656, 656] });
    expect(cropPath(undefined, [1920, 1080], "square", 30, 1)).toEqual({ width: 1080, height: 1080, xs: [420] });
  });

  it("eases to the focus once it leaves the middle, and stays inside the picture", () => {
    const { xs } = cropPath(track([...Array(5).fill([960, 500]), ...Array(30).fill([1900, 500])]), [1920, 1080], "vertical", 30, 105);
    expect(xs[0]).toBe(656);
    for (let n = 1; n < xs.length; n++) expect(xs[n] - xs[n - 1]).toBeGreaterThanOrEqual(0);
    for (let n = 1; n < xs.length; n++) expect(xs[n] - xs[n - 1]).toBeLessThan(110);
    expect(cropPath(track([[1900, 500]]), [1920, 1080], "vertical", 30, 1).xs).toEqual([1920 - 608]);
    expect(xs.at(-1)).toBe(1920 - 608);
  });

  it("doesn't move for a focus that wanders inside the middle", () => {
    const wander = Array.from({ length: 30 }, (_, i): [number, number] => [960 + (i % 2 ? 60 : -60), 500]);
    const { xs } = cropPath(track(wander), [1920, 1080], "vertical", 30, 90);
    expect(new Set(xs).size).toBe(1);
  });

  it("keeps the element the camera holds on: whole when it fits, from its start when it doesn't (GH-310)", () => {
    // The pointer sits in the element's middle; the element is 690 px wide, the vertical crop 608.
    const wide = cropPath(track(Array(30).fill([724, 217]), Array(30).fill([380, 140, 690, 160])), [1920, 1080], "vertical", 30, 90);
    expect(wide.xs.at(-1)).toBe(380);
    const narrow = cropPath(track(Array(30).fill([1500, 217]), Array(30).fill([1000, 140, 400, 160])), [1920, 1080], "vertical", 30, 90);
    expect(narrow.xs.at(-1)).toBe(1200 - 304);
  });

  it("goes back to the middle over a card", () => {
    const { xs } = cropPath(track([...Array(10).fill([1900, 500]), ...Array(40).fill(null)]), [1920, 1080], "vertical", 30, 150);
    expect(xs.at(-1)).toBe(656);
  });

  it("sends a command only where the crop moves", () => {
    expect(cropCommands([10, 10, 12, 12, 12, 14], 30)).toBe("0.0000 crop x 10;\n0.0667 crop x 12;\n0.1667 crop x 14;\n");
  });
});

it("finds where the reel shows a card, from the focus track's gaps", () => {
  expect(cardSpans(track([[1, 1], null, null, [1, 1], null]))).toEqual([[0.1, 0.3], [0.4, 0.5]]);
  expect(cardSpans(undefined)).toEqual([]);
});
