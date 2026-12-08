// The diagram card (GH-247): a Mermaid diagram (GH-245 decision 002), from the script or a file in the scripts folder,
// drawn in the card's theme and built part by part. Its props are checked where the script calls `card.diagram`; the
// record phase checks its Mermaid text (src/composer/media/diagrams.ts), and the card runtime (card-runtime/diagram.ts)
// draws it.
import type { ScriptFiles } from "./brand.ts";
import type { CardFile } from "./catalog.ts";
import { esc } from "./page.ts";
import { diagramHeader } from "./beats.ts";
import { cardSource } from "./source.ts";

export const DIAGRAM_REVEALS = ["build", "none"] as const;
const KEYS = ["diagram", "file", "reveal", "beats", "kicker", "title"];
/** The diagram types that build beat by beat (GH-324 decision 002), by the word their source starts with. */
const BEAT_TYPES: Record<string, string> = { flowchart: "flowchart", graph: "flowchart", sequenceDiagram: "sequence" };

/** A part of the diagram and what is said over it: the source lines up to `through` (1-based); the last beat, the rest. */
export interface DiagramBeat { through?: number; say: string }

/** A diagram card's props once checked. */
export interface DiagramProps {
  diagram: string;
  reveal: typeof DIAGRAM_REVEALS[number];
  beats?: DiagramBeat[];
  kicker?: string;
  title?: string;
}

/** Checks a diagram's beats (GH-324): each but the last up to a line after the type's, rising, the last up to the end. */
function checkBeats(value: unknown, diagram: string, word: string): DiagramBeat[] {
  if (!Array.isArray(value) || value.length < 2) {
    throw new Error(`${word}: beats must be a list of at least 2 beats, as in [{ through: 3, say: "…" }, { say: "…" }], got ${JSON.stringify(value)}`);
  }
  const { line: header, type } = diagramHeader(diagram);
  if (!BEAT_TYPES[type]) throw new Error(`${word}: beats take a flowchart or a sequence diagram; this one is a ${type}`);
  const last = diagram.split("\n").length;
  let before = header;
  return value.map((beat, i): DiagramBeat => {
    const name = `beats[${i}]`;
    if (typeof beat !== "object" || beat === null || Array.isArray(beat)) throw new Error(`${word}: ${name} must be an object, as in { through: 3, say: "…" }`);
    const b = beat as Record<string, unknown>;
    const unknown = Object.keys(b).find((key) => key !== "through" && key !== "say");
    if (unknown) throw new Error(`${word}: ${name}: unknown key ${JSON.stringify(unknown)}; a beat takes through and say`);
    if (typeof b.say !== "string" || !b.say.trim()) throw new Error(`${word}: ${name}.say must be non-empty text, got ${JSON.stringify(b.say)}`);
    if (i === value.length - 1) {
      if (b.through !== undefined) throw new Error(`${word}: ${name} is the last beat: it shows the rest, so it takes no through`);
      return { say: b.say };
    }
    if (b.through === undefined) throw new Error(`${word}: ${name}.through must be the source line it shows up to; only the last beat goes without`);
    if (!Number.isInteger(b.through) || (b.through as number) <= header || (b.through as number) >= last) {
      throw new Error(`${word}: ${name}.through must be a line from ${header + 1} to ${last - 1}, got ${JSON.stringify(b.through)}`);
    }
    if ((b.through as number) <= before) throw new Error(`${word}: ${name}.through must come after beats[${i - 1}]'s line ${before}`);
    before = b.through as number;
    return { through: b.through as number, say: b.say };
  });
}

/** Checks `card.diagram`'s props, reading a file it names, and returns them with the file's hash. */
export function checkDiagram(value: unknown, scripts: ScriptFiles, extra: readonly string[]): { props: DiagramProps; files: CardFile[] } {
  const word = "card.diagram()";
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error(`${word} takes an object, as in card.diagram({ file: "diagrams/checkout.mmd" }) or card.diagram({ diagram: "flowchart LR\\n  A --> B" })`);
  }
  const v = value as Record<string, unknown>;
  const known = [...KEYS, ...extra];
  const unknown = Object.keys(v).find((key) => !known.includes(key));
  if (unknown) throw new Error(`${word}: unknown prop ${JSON.stringify(unknown)}; it takes ${known.join(", ")}`);
  const { text, files } = cardSource(v, "diagram", scripts, word);
  const diagram = text.replace(/\r\n?/g, "\n").trim();
  if (!diagram) throw new Error(`${word}: the diagram is empty`);
  if (v.reveal !== undefined && !DIAGRAM_REVEALS.includes(v.reveal as DiagramProps["reveal"])) {
    throw new Error(`${word}: reveal must be ${DIAGRAM_REVEALS.map((r) => JSON.stringify(r)).join(" or ")}, got ${JSON.stringify(v.reveal)}`);
  }
  for (const key of ["kicker", "title"]) {
    if (v[key] !== undefined && (typeof v[key] !== "string" || !(v[key] as string).trim())) {
      throw new Error(`${word}: ${key} must be non-empty text, got ${JSON.stringify(v[key])}`);
    }
  }
  const reveal = (v.reveal as DiagramProps["reveal"] | undefined) ?? "build";
  if (v.beats !== undefined && reveal === "none") throw new Error(`${word}: beats build the diagram, so they don't go with reveal: "none"`);
  const props: DiagramProps = {
    diagram, reveal, ...(v.beats === undefined ? {} : { beats: checkBeats(v.beats, diagram, word) }),
    ...(v.kicker ? { kicker: v.kicker as string } : {}), ...(v.title ? { title: v.title as string } : {}),
  };
  return { props, files };
}

/** The diagram card's page body; the card runtime draws the diagram into `#fr-diagram` and says when it is ready. */
export function diagramBody(p: Record<string, unknown>): string {
  const words = p.kicker || p.title ? `<div class="fr-stack" style="gap:1rem">${p.kicker ? `<span class="fr-kicker fr-enter">${esc(p.kicker)}</span>` : ""}
${p.title ? `<h1 class="fr-title fr-title-m fr-enter fr-d1">${esc(p.title)}</h1>` : ""}</div>` : "";
  return `<style>
#fr-diagram{flex:1;min-height:0;display:flex;align-items:center;justify-content:center}
#fr-diagram svg{width:100%;height:100%;max-width:none!important}
</style><div class="fr-card" style="padding:${words ? "4.4rem" : "4rem"} 7rem 4rem;justify-content:flex-start;gap:2.6rem">${words}
<div id="fr-diagram"></div></div>
<script type="module" src="/fr/runtime/diagram.js"></script>`;
}
