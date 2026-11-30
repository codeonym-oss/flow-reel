import { describe, expect, it } from "vitest";
import { themeFor } from "../../src/composer/cards/brand.ts";
import { builtInBody } from "../../src/composer/cards/catalog.ts";
import { formatValue, seriesColours } from "../../src/composer/cards/chart.ts";
import { cardRequest } from "../../src/composer/cards/words.ts";

const chart = (value: unknown) => cardRequest("chart", [value], { root: "/tmp", dir: "/tmp" }, {});
const bar = { kind: "bar", labels: ["2.3", "2.4"], series: [{ name: "p95", values: [820, 490] }], unit: "ms" };

describe("the chart card (GH-248)", () => {
  it("takes a chart's data and grows it by default", () => {
    expect(chart({ ...bar, title: "Checkout time" }).props).toEqual({ ...bar, reveal: "grow", title: "Checkout time" });
    expect(chart({ kind: "donut", labels: ["a", "b"], series: [{ values: [1, 0] }], reveal: "none" }).props).toMatchObject({ reveal: "none" });
  });

  it("fails where the script calls it, naming the word", () => {
    expect(() => chart({ ...bar, kind: "pie" })).toThrow(/card.chart\(\): kind must be "bar", "line", "donut", got "pie"/);
    expect(() => chart({ ...bar, labels: [] })).toThrow(/labels must be 1 to 24 pieces of text/);
    expect(() => chart({ ...bar, series: [] })).toThrow(/series must be 1 to 6 objects/);
    expect(() => chart({ ...bar, series: [{ values: [1] }] })).toThrow(/series\[0\] has 1 values for 2 labels/);
    expect(() => chart({ ...bar, series: [{ values: [1, "2"] }] })).toThrow(/series\[0\]: values must be numbers/);
    expect(() => chart({ ...bar, series: [{ values: [1, Number.NaN] }] })).toThrow(/values must be numbers/);
    expect(() => chart({ ...bar, series: [{ name: "a", values: [1, 2] }, { values: [3, 4] }] })).toThrow(/series\[1\] needs a name, for the legend/);
    expect(() => chart({ ...bar, series: [{ values: [1, 2], colour: "red" }] })).toThrow(/series\[0\]: unknown key "colour"/);
    expect(() => chart({ kind: "donut", labels: ["a", "b"], series: [{ values: [1, -2] }] })).toThrow(/a donut's values can't be negative/);
    expect(() => chart({ kind: "donut", labels: ["a", "b"], series: [{ values: [0, 0] }] })).toThrow(/a donut's values add up to 0/);
    expect(() => chart({ kind: "donut", labels: ["a"], series: [{ name: "x", values: [1] }, { name: "y", values: [2] }] })).toThrow(/a donut takes one series/);
    expect(() => chart({ ...bar, reveal: "build" })).toThrow(/reveal must be "grow" or "none"/);
    expect(() => chart({ ...bar, height: 3 })).toThrow(/unknown prop "height"/);
  });

  it("starts the series' colours with the accent, leaving out others too close to it", () => {
    expect(seriesColours("#ff8f57")).not.toContain("#f2a541");
    expect(seriesColours("#6e9bff")).toEqual(["var(--fr-accent)", "#f2a541", "#e5677c", "#3fb59a", "#d98ad8", "#b5cf4a"]);
    for (const accent of ["#ff0000", "#00ff00", "#0000ff", "#46d3c8", "#2b59d9", "#ffcc00"]) expect(seriesColours(accent), accent).toHaveLength(6);
  });

  it("writes values with their unit", () => {
    expect(formatValue(490, "ms")).toBe("490 ms");
    expect(formatValue(40, "%")).toBe("40%");
    expect(formatValue(1234.5)).toBe("1,235");
    expect(formatValue(0.125)).toBe("0.13");
  });

  it("draws an SVG chart, timed from the card's way in, with labels and values escaped", () => {
    const context = { props: {}, durationMs: 4000, enterMs: 400, fonts: {}, theme: themeFor("ink") };
    const body = builtInBody("chart", { ...bar, labels: ["<a>", "b"], reveal: "grow" }, context);
    expect(body).toContain("<svg viewBox");
    expect(body).toContain("&lt;a&gt;");
    expect(body).toContain("820 ms");
    expect(body).toContain("--t:550ms");
    const still = builtInBody("chart", { ...bar, reveal: "none" }, context);
    expect(still).not.toContain('class="bar"');
  });
});
