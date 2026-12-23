import { describe, expect, it } from "vitest";
import { lasting, nameOf } from "../../web/src/data.ts";
import { spread } from "../../web/src/stills.ts";

const pixels = (...values: number[]) => values.flatMap((v) => [v, v, v, 255]);

describe("a reel's card", () => {
  it("prefers a frame that shows something to a blank one", () => {
    expect(spread(pixels(13, 13, 13, 13))).toBe(0);
    expect(spread(pixels(0, 255, 0, 255))).toBeGreaterThan(spread(pixels(10, 20, 10, 20)));
    expect(spread([])).toBe(0);
  });

  it("names a script once when its folder has the same name", () => {
    expect(nameOf("tour/tour")).toEqual({ title: "tour" });
    expect(nameOf("cards/chart")).toEqual({ title: "chart", folder: "cards" });
    expect(nameOf("quick")).toEqual({ title: "quick" });
  });

  it("says a long time in words", () => {
    expect([38, 242, 49_720, 7200].map(lasting)).toEqual(["38 s", "4 min", "13 h 49 min", "2 h"]);
  });
});
