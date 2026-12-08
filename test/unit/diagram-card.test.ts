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

  it("takes beats on flowcharts and sequence diagrams, each up to a source line, the last up to the end (GH-324)", () => {
    const flow = "flowchart LR\n  A --> B\n  B --> C\n  C --> D";
    const beats = [{ through: 2, say: "A hands to B." }, { through: 3, say: "B to C." }, { say: "And C to D." }];
    expect(diagram({ diagram: flow, beats }).props).toMatchObject({ beats });
    const sequence = "%% the sign-in\nsequenceDiagram\n  A->>B: hi\n  B->>A: hello";
    expect(diagram({ diagram: sequence, beats: [{ through: 3, say: "A asks." }, { say: "B answers." }] }).props.beats).toHaveLength(2);
    expect(diagram({ diagram: "graph TD\n  A --> B\n  B --> C", beats: [{ through: 2, say: "a" }, { say: "b" }] }).props.beats).toHaveLength(2);
  });

  it("refuses beats that don't fit the diagram, naming the beat", () => {
    const flow = "flowchart LR\n  A --> B\n  B --> C\n  C --> D";
    const beats = (value: unknown) => diagram({ diagram: flow, beats: value });
    expect(() => beats("A")).toThrow(/card.diagram\(\): beats must be a list of at least 2 beats/);
    expect(() => beats([{ say: "only" }])).toThrow(/beats must be a list of at least 2 beats/);
    expect(() => beats([{ through: 2, say: " " }, { say: "b" }])).toThrow(/beats\[0\].say must be non-empty text/);
    expect(() => beats([{ through: 2, say: "a", line: 1 }, { say: "b" }])).toThrow(/beats\[0\]: unknown key "line"; a beat takes through and say/);
    expect(() => beats([{ say: "a" }, { say: "b" }])).toThrow(/beats\[0\].through must be the source line it shows up to/);
    expect(() => beats([{ through: 1, say: "a" }, { say: "b" }])).toThrow(/beats\[0\].through must be a line from 2 to 3, got 1/);
    expect(() => beats([{ through: 4, say: "a" }, { say: "b" }])).toThrow(/beats\[0\].through must be a line from 2 to 3, got 4/);
    expect(() => beats([{ through: 3, say: "a" }, { through: 2, say: "b" }, { say: "c" }])).toThrow(/beats\[1\].through must come after beats\[0\]'s line 3/);
    expect(() => beats([{ through: 2, say: "a" }, { through: 4, say: "b" }])).toThrow(/beats\[1\] is the last beat: it shows the rest, so it takes no through/);
    expect(() => diagram({ diagram: flow, reveal: "none", beats: [{ through: 2, say: "a" }, { say: "b" }] })).toThrow(/beats build the diagram, so they don't go with reveal: "none"/);
    expect(() => diagram({ diagram: "pie\n  \"A\": 1\n  \"B\": 2", beats: [{ through: 2, say: "a" }, { say: "b" }] }))
      .toThrow(/beats take a flowchart or a sequence diagram; this one is a pie/);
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
