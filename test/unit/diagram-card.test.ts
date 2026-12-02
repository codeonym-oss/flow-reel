import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { builtInBody } from "../../src/composer/cards/catalog.ts";
import { themeFor } from "../../src/composer/cards/brand.ts";
import { cardRequest } from "../../src/composer/cards/words.ts";

const root = mkdtempSync(join(tmpdir(), "fr-diagram-"));
mkdirSync(join(root, "diagrams"));
writeFileSync(join(root, "diagrams", "checkout.mmd"), "flowchart LR\r\n  Cart --> Pay\r\n\r\n");
writeFileSync(join(root, "diagrams", "blank.mmd"), "\n  \n");
const files = { root, dir: root };
const diagram = (value: unknown) => cardRequest("diagram", [value], files, {});

describe("the diagram card (GH-247)", () => {
  it("takes Mermaid from the script and builds it by default", () => {
    const { props, files: used } = diagram({ diagram: "flowchart LR\n  A --> B", title: "Flow" });
    expect(props).toEqual({ diagram: "flowchart LR\n  A --> B", reveal: "build", title: "Flow" });
    expect(used).toEqual([]);
  });

  it("reads a file in the scripts folder, and hashes it", () => {
    const { props, files: used } = diagram({ file: "diagrams/checkout.mmd", reveal: "none", kicker: "How" });
    expect(props).toEqual({ diagram: "flowchart LR\n  Cart --> Pay", reveal: "none", kicker: "How" });
    expect(used).toEqual([{ path: "diagrams/checkout.mmd", sha256: expect.stringMatching(/^[0-9a-f]{64}$/) }]);
  });

  it("fails where the script calls it, naming the word", () => {
    expect(() => diagram({})).toThrow(/card.diagram\(\) takes either diagram, the text itself, or file/);
    expect(() => diagram({ diagram: "a", file: "diagrams/checkout.mmd" })).toThrow(/either diagram/);
    expect(() => diagram({ diagram: " " })).toThrow(/diagram must be non-empty text/);
    expect(() => diagram({ file: "diagrams/blank.mmd" })).toThrow(/the diagram is empty/);
    expect(() => diagram({ file: "diagrams/missing.mmd" })).toThrow(/card.diagram\(\): file: diagrams\/missing.mmd doesn't exist/);
    expect(() => diagram({ diagram: "a", reveal: "lines" })).toThrow(/reveal must be "build" or "none"/);
    expect(() => diagram({ diagram: "a", title: 3 })).toThrow(/title must be non-empty text/);
    expect(() => diagram({ diagram: "a", shape: "x" })).toThrow(/unknown prop "shape"/);
    expect(() => diagram("flowchart LR")).toThrow(/takes an object/);
  });

  it("takes the card options with its props", () => {
    expect(diagram({ diagram: "a", ms: 6000, theme: "paper", exit: "zoom" })).toMatchObject({ ms: 6000, theme: "paper", exit: "zoom" });
  });

  it("draws a box the card runtime fills", () => {
    const body = builtInBody("diagram", { title: "<Flow>" }, { props: {}, durationMs: 3000, enterMs: 400, fonts: {}, theme: themeFor("ink") });
    expect(body).toContain('<div id="fr-diagram"></div>');
    expect(body).toContain('<script type="module" src="/fr/runtime/diagram.js"></script>');
    expect(body).toContain("&lt;Flow&gt;");
  });
});
