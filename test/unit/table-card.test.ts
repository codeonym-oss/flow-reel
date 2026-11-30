import { describe, expect, it } from "vitest";
import { themeFor } from "../../src/composer/cards/brand.ts";
import { builtInBody } from "../../src/composer/cards/catalog.ts";
import { cardRequest } from "../../src/composer/cards/words.ts";

const table = (value: unknown) => cardRequest("table", [value], { root: "/tmp", dir: "/tmp" }, {});
const columns = ["Plan", "Seats", "Price"];
const rows = [["Free", 1, 0], ["Team", 10, 12], ["Business", 1000, 39.5]];

describe("the table card (GH-276)", () => {
  it("takes a header and rows, shown one after another by default", () => {
    expect(table({ columns, rows, title: "Plans" }).props).toEqual({ columns, rows, reveal: "rows", title: "Plans" });
    expect(table({ columns, rows, highlight: 2, reveal: "none", kicker: "Pricing" }).props).toMatchObject({ highlight: 2, reveal: "none", kicker: "Pricing" });
  });

  it("fails where the script calls it, naming the word", () => {
    expect(() => table({ columns: ["Plan"], rows })).toThrow(/card.table\(\): columns must be a list of 2 to 6 non-empty texts/);
    expect(() => table({ columns: ["a", "b", "c", "d", "e", "f", "g"], rows })).toThrow(/columns must be a list of 2 to 6/);
    expect(() => table({ columns: ["Plan", " "], rows })).toThrow(/columns must be/);
    expect(() => table({ columns, rows: [] })).toThrow(/rows must be a list of rows/);
    expect(() => table({ columns, rows: Array.from({ length: 11 }, () => ["a", 1, 2]) })).toThrow(/11 rows is too many to read on a card; show at most 10/);
    expect(() => table({ columns, rows: [["Free", 1]] })).toThrow(/rows\[0\] must have 3 cells, one for each column/);
    expect(() => table({ columns, rows: [["Free", 1, null]] })).toThrow(/rows\[0\]\[2\] must be text or a number/);
    expect(() => table({ columns, rows: [["Free", 1, Infinity]] })).toThrow(/rows\[0\]\[2\] must be text or a number/);
    expect(() => table({ columns, rows, highlight: 4 })).toThrow(/highlight must be a row's number, from 1 to 3/);
    expect(() => table({ columns, rows, highlight: 1.5 })).toThrow(/highlight must be/);
    expect(() => table({ columns, rows, reveal: "grow" })).toThrow(/reveal must be "rows" or "none"/);
    expect(() => table({ columns, rows, caption: "x" })).toThrow(/unknown prop "caption"/);
  });

  it("shows the rows in order, escaped, numbers grouped and aligned right, the marked row marked", () => {
    const body = builtInBody("table", { columns, rows: [["<b>", 1, 0], ["Team", 1000, 12.5]], reveal: "rows", highlight: 2 },
      { props: {}, durationMs: 5000, enterMs: 400, fonts: {}, theme: themeFor("ink") });
    expect(body).toContain("<td>&lt;b&gt;</td>");
    expect(body).toContain('<td class="num">1,000</td>');
    expect(body).toContain('<th class="num">Seats</th>');
    expect(body).toContain('<th>Plan</th>');
    expect(body.match(/class="row mark"/g)).toHaveLength(1);
    const times = [...body.matchAll(/--t:(\d+)ms/g)].map((m) => Number(m[1]));
    expect(times).toEqual([550, 3000]);
  });

  it("shows the whole table from the start with reveal none", () => {
    const body = builtInBody("table", { columns, rows, reveal: "none" }, { props: {}, durationMs: 5000, enterMs: 400, fonts: {}, theme: themeFor("paper") });
    expect(body).not.toContain("fr-rise .6s");
  });
});
