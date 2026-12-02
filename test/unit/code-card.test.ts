import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { bundledLanguagesInfo } from "shiki/langs";
import { describe, expect, it } from "vitest";
import { builtInBody } from "../../src/composer/cards/catalog.ts";
import { themeFor } from "../../src/composer/cards/brand.ts";
import { lineNumbers } from "../../src/composer/cards/code.ts";
import { LANGUAGES } from "../../src/composer/cards/languages.ts";
import { cardRequest } from "../../src/composer/cards/words.ts";
import { fileFor } from "../../src/composer/media/cards.ts";

const root = mkdtempSync(join(tmpdir(), "fr-code-"));
mkdirSync(join(root, "snippets"));
writeFileSync(join(root, "snippets", "save.ts"), Array.from({ length: 60 }, (_, i) => `    const line${i + 1} = ${i + 1};`).join("\n") + "\n");
writeFileSync(join(root, "snippets", "notes.unknownending"), "hello\n");
const files = { root, dir: root };
const code = (value: unknown) => cardRequest("code", [value], files, {});

describe("the code card (GH-246)", () => {
  it("keeps Shiki's languages and aliases, so a language checked in the script is one the card runtime loads", () => {
    const names = [...new Set(bundledLanguagesInfo.flatMap((l) => [l.id, ...(l.aliases ?? [])]))].sort();
    expect(LANGUAGES).toEqual(names);
  });

  it("takes code from the script, with its language, and reveals it line by line by default", () => {
    const { props, files: used, theme } = code({ code: "npm install flow-reel\n", language: "shell", title: "Install" });
    expect(props).toEqual({ code: "npm install flow-reel", language: "shell", start: 1, highlight: [], reveal: "lines", title: "Install" });
    expect(used).toEqual([]);
    expect(theme).toBe("ink");
  });

  it("reads a part of a file, numbered as in the file, without its common indent, its language from its ending", () => {
    const { props, files: used } = code({ file: "snippets/save.ts", lines: "10-12", highlight: [11], reveal: "type" });
    expect(props).toMatchObject({ code: "const line10 = 10;\nconst line11 = 11;\nconst line12 = 12;", language: "ts", start: 10,
      highlight: [11], reveal: "type", label: "save.ts" });
    expect(used).toEqual([{ path: "snippets/save.ts", sha256: expect.stringMatching(/^[0-9a-f]{64}$/) }]);
    expect(code({ file: "snippets/notes.unknownending" }).props).toMatchObject({ language: "text", label: "notes.unknownending" });
  });

  it("reads line numbers as a number, a list or ranges", () => {
    expect(lineNumbers(4, "x")).toEqual([4]);
    expect(lineNumbers([6, 4, 4], "x")).toEqual([4, 6]);
    expect(lineNumbers("4-6, 9", "x")).toEqual([4, 5, 6, 9]);
    for (const bad of ["6-4", "a", "", 0, -1, 1.5, [], [0]]) expect(() => lineNumbers(bad, "x"), String(bad)).toThrow(/x must be a line number/);
  });

  it("fails where the script calls it, naming the word", () => {
    expect(() => code({})).toThrow(/card.code\(\) takes either code, the text itself, or file/);
    expect(() => code({ code: "a", file: "snippets/save.ts" })).toThrow(/either code/);
    expect(() => code({ code: "   " })).toThrow(/code must be non-empty text/);
    expect(() => code({ file: "snippets/missing.ts" })).toThrow(/card.code\(\): file: snippets\/missing.ts doesn't exist/);
    expect(() => code({ file: "snippets/save.ts" })).toThrow(/60 lines is too many to read on a card; show at most 40, with lines: "10-40"/);
    expect(() => code({ file: "snippets/save.ts", lines: "1-3,5" })).toThrow(/lines must be one range/);
    expect(() => code({ file: "snippets/save.ts", lines: "58-61" })).toThrow(/go past the code's 60 lines/);
    expect(() => code({ code: "a", language: "klingon" })).toThrow(/unknown language "klingon"/);
    expect(() => code({ code: "a\nb", highlight: 3 })).toThrow(/highlight 3 is not among the lines shown, 1 to 2/);
    expect(() => code({ code: "a", reveal: "fly" })).toThrow(/reveal must be "lines", "type", "none"/);
    expect(() => code({ code: "a", colour: "red" })).toThrow(/unknown prop "colour"/);
    expect(() => cardRequest("code", [{ code: "a" }, {}], files, {})).toThrow(/takes one object/);
  });

  it("takes the card options with its props", () => {
    expect(code({ code: "a", ms: 5000, theme: "paper", enter: "slide" })).toMatchObject({ ms: 5000, theme: "paper", enter: "slide" });
  });

  it("draws a window the card runtime fills, in a light or a dark set of colours", () => {
    const context = { props: {}, durationMs: 3000, enterMs: 400, fonts: {} };
    const dark = builtInBody("code", { language: "ts", label: "save.ts" }, { ...context, theme: themeFor("ink") });
    expect(dark).toContain('<pre id="fr-code"></pre>');
    expect(dark).toContain('<script type="module" src="/fr/runtime/code.js"></script>');
    expect(dark).toContain("--fr-code-token-string:#a5d6a7");
    expect(builtInBody("code", { language: "ts" }, { ...context, theme: themeFor("paper") })).toContain("--fr-code-token-string-expression:#2e7d32");
  });

  it("serves the card runtime's files on the card origin, and nothing else from it", () => {
    const served = (path: string) => fileFor(path, "b.png", root)?.replaceAll("\\", "/");
    expect(served("/fr/runtime/code.js")).toMatch(/dist\/cards\/code\.js$/);
    expect(served("/fr/runtime/chunks/ts-abc.js")).toMatch(/dist\/cards\/chunks\/ts-abc\.js$/);
    expect(fileFor("/fr/runtime/../../package.json", "b.png", root)).toBeUndefined();
    expect(fileFor("/fr/runtime/chunks/../../x.js", "b.png", root)).toBeUndefined();
    expect(served("/fr/runtime/formula.css")).toMatch(/dist\/cards\/formula\.css$/);
    expect(fileFor("/fr/runtime/formula.html", "b.png", root)).toBeUndefined();
  });
});
