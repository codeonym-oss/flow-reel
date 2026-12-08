// The diagram card's runtime (GH-247): draws a Mermaid diagram in the card's theme, fits it, and builds it part by part
// in reading order along its direction, edges drawn as strokes; with beats (GH-324 decision 002), in its source's
// order, each beat from its own start. Only opacity and strokes move: Mermaid places its parts with transforms, which a
// CSS transform would replace.
import mermaid from "mermaid";
import { beatOfLine, beatSpans, diagramLines } from "../src/composer/cards/beats.ts";
import { card, ready } from "./page.ts";

interface DiagramProps { diagram: string; reveal: "build" | "none"; beats?: { through?: number }[]; beatsMs?: number[] }
/** What builds together, in a beat, from a source line. */
interface Part { els: Element[]; beat: number; line: number }

/** The parts a diagram builds from, by Mermaid's classes; a part inside another one comes with it. */
const PARTS = [
  "g.cluster", "g.node", ".edgePaths > path", "g.edgeLabel", // flowcharts, state and class diagrams
  "g.actor", "rect.actor", "text.actor", "line.actor-line", ".messageLine0", ".messageLine1", ".messageText", // sequence
  "g.note", "rect.note", ".noteText", ".activation0", ".activation1", ".activation2", ".loopLine", ".loopText", ".labelBox", ".labelText",
  "path.relation", "g.classGroup", "g.stateGroup", ".transition", "g.entityBox", "g.er", // class, state, entity-relationship
  ".section", ".task", ".taskText", ".pieCircle", ".slice", ".legend", "g.mindmap-node", ".timeline-node", ".commit", ".branch",
].join(",");
const EDGE = /edge|link|relation|transition|messageLine|actor-line|loopLine|branch/;

ready(async () => {
  const { diagram, reveal, beats, beatsMs } = card.props as unknown as DiagramProps;
  const t = card.theme;
  const font = getComputedStyle(document.documentElement).getPropertyValue("--fr-font-body").trim();
  await document.fonts.load(`16px ${font}`);
  mermaid.initialize({
    startOnLoad: false, securityLevel: "strict", theme: "base", fontFamily: font, deterministicIds: true,
    themeVariables: {
      darkMode: luminance(t.bg) < 0.5, background: t.bg, fontFamily: font, fontSize: "22px",
      primaryColor: t.surface, primaryTextColor: t.fg, primaryBorderColor: t.accent, lineColor: t.muted,
      secondaryColor: t.surface, secondaryTextColor: t.fg, secondaryBorderColor: t.line,
      tertiaryColor: t.bg, tertiaryTextColor: t.fg, tertiaryBorderColor: t.line,
      mainBkg: t.surface, nodeBorder: t.accent, clusterBkg: t.bg, clusterBorder: t.line, edgeLabelBackground: t.bg,
      textColor: t.fg, titleColor: t.fg, noteBkgColor: t.surface, noteTextColor: t.fg, noteBorderColor: t.line,
      actorBkg: t.surface, actorBorder: t.accent, actorTextColor: t.fg, actorLineColor: t.line, signalColor: t.muted,
      signalTextColor: t.fg, labelBoxBkgColor: t.surface, labelBoxBorderColor: t.line, labelTextColor: t.fg,
      loopTextColor: t.fg, activationBkgColor: t.line, activationBorderColor: t.muted, sequenceNumberColor: t.onAccent,
    },
  });
  // A syntax error rejects, and the render fails with Mermaid's message, which names the line.
  const { svg } = await mermaid.render("fr-d", diagram);
  const box = document.getElementById("fr-diagram")!;
  box.innerHTML = svg;
  const root = box.querySelector("svg")!;
  root.removeAttribute("height");
  root.setAttribute("preserveAspectRatio", "xMidYMid meet");
  if (reveal === "none") return;
  const parts = beats ? sourceOrder(root, diagram, beats.map((b) => b.through), await mermaid.mermaidAPI.getDiagramFromText(diagram))
    : readingOrder(root).map((el) => ({ els: [el], beat: 0, line: 0 }));
  beatSpans(beats ? beatsMs : undefined, card.durationMs, card.enterMs).forEach(({ start, end }, beat) => {
    const mine = parts.filter((p) => p.beat === beat);
    const step = mine.length ? (end - start) / mine.length : 0;
    const ms = Math.min(600, Math.max(250, step * 2.5));
    mine.forEach((part, i) => part.els.forEach((el) => show(el, start + i * step, ms)));
  });
});

/** Fades a part in at `delay`, drawing it as a stroke if it is an edge. */
function show(el: Element, delay: number, ms: number) {
  el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: ms * 0.6, delay, fill: "both", easing: "ease-out" });
  const isEdge = EDGE.test(el.getAttribute("class") ?? "") || el.parentElement?.classList.contains("edgePaths");
  if (isEdge && el instanceof SVGGeometryElement) {
    const length = el.getTotalLength();
    el.style.strokeDasharray = `${length}`;
    el.animate([{ strokeDashoffset: length }, { strokeDashoffset: 0 }], { duration: ms, delay, fill: "both", easing: "cubic-bezier(.4,0,.2,1)" });
  }
}

/** The parts in reading order: along the diagram's longer side first, so a left-to-right flow builds from the left. */
function readingOrder(root: SVGSVGElement): Element[] {
  const all = [...root.querySelectorAll<SVGGraphicsElement>(PARTS)];
  const parts = all.filter((el) => !all.some((other) => other !== el && other.contains(el)));
  const { width, height } = root.getBoundingClientRect();
  const across = width >= height;
  const at = (el: Element) => { const r = el.getBoundingClientRect(); return across ? [r.left, r.top] : [r.top, r.left]; };
  return parts.map((el) => ({ el, key: at(el) })).sort((a, b) => a.key[0] - b.key[0] || a.key[1] - b.key[1]).map((p) => p.el);
}

/**
 * The parts in their source's order (GH-324 decision 002), each in the beat its line falls in: a participant's boxes
 * and life line together, a message's line with its words, a flowchart's nodes, edges with their labels, subgraphs.
 */
function sourceOrder(root: SVGSVGElement, diagram: string, throughs: (number | undefined)[], { db }: { db: unknown }): Part[] {
  const { type, lines } = diagramLines(diagram, db as Parameters<typeof diagramLines>[1]);
  const parts: Part[] = [];
  const add = (els: Element[], line: number | undefined) => {
    if (line !== undefined && els.length) parts.push({ els, beat: beatOfLine(line, throughs), line });
  };
  if (type === "sequence") {
    const centre = (el: Element) => { const r = el.getBoundingClientRect(); return r.left + r.width / 2; };
    const bottoms = [...root.querySelectorAll(".actor-bottom")].map((el) => el.parentElement!);
    for (const life of root.querySelectorAll("line.actor-line[data-id]")) {
      const x = centre(life);
      add([life.parentElement!, ...bottoms.filter((b) => Math.abs(centre(b) - x) < 2)], lines.get(`actor:${life.getAttribute("data-id")}`));
    }
    const entry = (el: Element) => /^i\d+$/.test(el.getAttribute("data-id") ?? "");
    for (const el of [...root.querySelectorAll("[data-id]")].filter(entry)) {
      const words: Element[] = [];
      for (let before = el.previousElementSibling; before?.classList.contains("messageText"); before = before.previousElementSibling) words.unshift(before);
      add([...words, el], lines.get(el.getAttribute("data-id")!));
    }
    // What Mermaid doesn't mark (activations, numbers, a rect block's ground) comes with the first message at or below it.
    const messages = parts.filter((p) => entry(p.els.at(-1)!)).map((p) => ({ p, top: p.els.at(-1)!.getBoundingClientRect().top }));
    const marked = parts.flatMap((p) => p.els);
    for (const el of root.children) {
      if (["style", "defs"].includes(el.tagName) || marked.some((m) => m === el || el.contains(m) || m.contains(el))) continue;
      const top = el.getBoundingClientRect().top;
      const near = messages.filter((m) => m.top >= top - 1).sort((a, b) => a.top - b.top)[0]?.p ?? parts.at(-1);
      near?.els.push(el);
    }
  } else {
    for (const el of root.querySelectorAll("g.cluster")) add([el], lines.get(`subgraph:${el.id.replace(/^fr-d-/, "")}`));
    for (const el of root.querySelectorAll("g.node")) add([el], lines.get(`node:${el.id.replace(/^fr-d-/, "")}`));
    for (const el of root.querySelectorAll("path[data-id]")) {
      const id = el.getAttribute("data-id")!;
      const label = [...root.querySelectorAll(".edgeLabel")].filter((l) => l.querySelector(`[data-id="${CSS.escape(id)}"]`));
      add([el, ...label], lines.get(`edge:${id}`));
    }
  }
  return parts.sort((a, b) => a.line - b.line);
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
