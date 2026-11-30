import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { themeFor } from "../../src/composer/cards/brand.ts";
import { builtInBody } from "../../src/composer/cards/catalog.ts";
import { cardRequest } from "../../src/composer/cards/words.ts";
import { checkFormulas } from "../../src/composer/media/formulas.ts";

const root = mkdtempSync(join(tmpdir(), "fr-formula-"));
mkdirSync(join(root, "formulas"));
writeFileSync(join(root, "formulas", "sum.tex"), "\\sum_{i=1}^{n} i\r\n  = \\frac{n(n+1)}{2}\r\n\r\n  \r\nE = mc^2\n");
const files = { root, dir: root };
const formula = (value: unknown) => cardRequest("formula", [value], files, {});

describe("the formula card (GH-265)", () => {
  it("takes TeX from the script, one formula per blank-line-separated part, and builds by default", () => {
    const { props, files: used } = formula({ formula: "a^2 + b^2 = c^2\n\n  E = mc^2  ", title: "Two facts" });
    expect(props).toEqual({ formulas: ["a^2 + b^2 = c^2", "E = mc^2"], reveal: "build", title: "Two facts" });
    expect(used).toEqual([]);
  });

  it("reads a .tex file in the scripts folder, and hashes it", () => {
    const { props, files: used } = formula({ file: "formulas/sum.tex", reveal: "none", kicker: "Why" });
    expect(props).toEqual({ formulas: ["\\sum_{i=1}^{n} i\n  = \\frac{n(n+1)}{2}", "E = mc^2"], reveal: "none", kicker: "Why" });
    expect(used).toEqual([{ path: "formulas/sum.tex", sha256: expect.stringMatching(/^[0-9a-f]{64}$/) }]);
  });

  it("fails where the script calls it, naming the word", () => {
    expect(() => formula({})).toThrow(/card.formula\(\) takes either formula, the text itself, or file/);
    expect(() => formula({ formula: " " })).toThrow(/formula must be non-empty text/);
    expect(() => formula({ formula: Array.from({ length: 7 }, (_, i) => `x_${i}`).join("\n\n") })).toThrow(/at most 6 formulas/);
    expect(() => formula({ formula: "x", reveal: "lines" })).toThrow(/reveal must be "build" or "none"/);
    expect(() => formula({ formula: "x", size: 3 })).toThrow(/unknown prop "size"/);
    expect(() => formula("E = mc^2")).toThrow(/takes an object/);
    expect(formula({ formula: "x", ms: 5000, theme: "paper" })).toMatchObject({ ms: 5000, theme: "paper" });
  });

  it("checks the TeX with KaTeX, failing with its message", async () => {
    await expect(checkFormulas(["\\frac{a}{b}", "\\sqrt[3]{x}"])).resolves.toBeUndefined();
    await expect(checkFormulas(["x", "\\frac{a}{"])).rejects.toThrow(/^card.formula\(\): KaTeX parse error: Unexpected end of input/);
    await expect(checkFormulas(["\\notacommand"])).rejects.toThrow(/Undefined control sequence: \\notacommand/);
  });

  it("draws a box the card runtime fills, with KaTeX's stylesheet from the runtime", () => {
    const body = builtInBody("formula", { title: "<Sum>" }, { props: {}, durationMs: 3000, enterMs: 400, fonts: {}, theme: themeFor("ink") });
    expect(body).toContain('<link rel="stylesheet" href="/fr/runtime/formula.css">');
    expect(body).toContain('<div id="fr-formula"></div>');
    expect(body).toContain('<script type="module" src="/fr/runtime/formula.js"></script>');
    expect(body).toContain("&lt;Sum&gt;");
  });
});
