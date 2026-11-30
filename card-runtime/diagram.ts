// The diagram card's runtime (GH-247): draws a Mermaid diagram in the card's theme, fits it, and builds it part by part
// in reading order along its direction, edges drawn as strokes. Only opacity and strokes move: Mermaid places its parts
// with transforms, which a CSS transform would replace.
import mermaid from "mermaid";
import { buildTimes, card, ready } from "./page.ts";

interface DiagramProps { diagram: string; reveal: "build" | "none" }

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
  const { diagram, reveal } = card.props as unknown as DiagramProps;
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
  const all = [...root.querySelectorAll<SVGGraphicsElement>(PARTS)];
  const parts = all.filter((el) => !all.some((other) => other !== el && other.contains(el)));
  if (!parts.length) return;
  // Reading order: along the diagram's longer side first, so a left-to-right flow builds from the left.
  const { width, height } = root.getBoundingClientRect();
  const across = width >= height;
  const at = (el: Element) => { const r = el.getBoundingClientRect(); return across ? [r.left, r.top] : [r.top, r.left]; };
  const ordered = parts.map((el) => ({ el, key: at(el) })).sort((a, b) => a.key[0] - b.key[0] || a.key[1] - b.key[1]).map((p) => p.el);
  const { start, step } = buildTimes(ordered.length);
  const ms = Math.min(600, Math.max(250, step * 2.5));
  ordered.forEach((el, i) => {
    const delay = start + i * step;
    el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: ms * 0.6, delay, fill: "both", easing: "ease-out" });
    const isEdge = EDGE.test(el.getAttribute("class") ?? "") || el.parentElement?.classList.contains("edgePaths");
    if (isEdge && el instanceof SVGGeometryElement) {
      const length = el.getTotalLength();
      el.style.strokeDasharray = `${length}`;
      el.animate([{ strokeDashoffset: length }, { strokeDashoffset: 0 }], { duration: ms, delay, fill: "both", easing: "cubic-bezier(.4,0,.2,1)" });
    }
  });
});

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
