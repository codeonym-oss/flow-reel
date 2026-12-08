// Beats (GH-324): when each beat of a card builds, and, for a diagram, which source line each of its parts comes from
// (decision 002). Pure, with no imports, so the card runtime, the diagram check and the steps card share it.

/** The line (1-based) that names the diagram's type, past a front matter block and `%%` comments, and its first word. */
export function diagramHeader(diagram: string): { line: number; type: string } {
  const lines = diagram.split("\n");
  let i = 0;
  if (lines[0]?.trim() === "---") {
    i = lines.findIndex((line, at) => at > 0 && line.trim() === "---") + 1;
    if (i === 0) i = lines.length;
  }
  while (i < lines.length && (!lines[i].trim() || lines[i].trim().startsWith("%%"))) i++;
  return { line: i + 1, type: lines[i]?.trim().split(/\s+/)[0] ?? "" };
}

/** When a build runs, in card time. */
export interface BuildSpan { start: number; end: number }

/**
 * When each beat builds: from its start, or the end of the card's way in, to 60% of the way to the next beat (or the
 * card's end), at least 0.4 s long. Without beats, one build from the end of the way in to 60% of the card.
 */
export function beatSpans(beatsMs: readonly number[] | undefined, durationMs: number, enterMs: number): BuildSpan[] {
  const starts = beatsMs?.length ? beatsMs : [0];
  return starts.map((at, i) => {
    const start = Math.max(enterMs + 150, at);
    const next = starts[i + 1] ?? durationMs;
    return { start, end: Math.max(start + 400, at + (next - at) * 0.6) };
  });
}

/** The beat a source line (1-based) shows in: the first whose `through` reaches it, else the last. */
export function beatOfLine(line: number, throughs: readonly (number | undefined)[]): number {
  const at = throughs.findIndex((through) => through !== undefined && line <= through);
  return at < 0 ? throughs.length - 1 : at;
}

/** The source's lines after the diagram's type, numbered from 1, without blank lines and `%%` comments. */
function bodyLines(source: string): { n: number; text: string }[] {
  const { line: header } = diagramHeader(source);
  return source.split("\n").map((text, i) => ({ n: i + 1, text: text.trim() }))
    .filter(({ n, text }) => n > header && text && !text.startsWith("%%"));
}

const ARROW = /(<<-{1,2}>>|-{1,2}(?:>>|>|x|\)))\s*([+-])?/;
const BLOCK = /^(loop|alt|opt|par|par_over|critical|break|rect)\b/i;
const QUIET = /^(create|destroy|title|acctitle|accdescr|links?|properties|details)\b/i;

/**
 * A sequence diagram's lines: for each entry of Mermaid's message list (messages, notes, activations, block lines), in
 * order, the line it comes from, a block's `end` giving its opening line; and the line each participant shows from,
 * its declaration or the first line that uses it.
 */
export function sequenceLines(source: string): { entries: number[]; participants: Map<string, number> } {
  const entries: number[] = [];
  const participants = new Map<string, number>();
  const meet = (ids: string[], n: number) => ids.forEach((id) => { if (id && !participants.has(id)) participants.set(id, n); });
  // The blocks open: a box draws nothing of its own, a block's lines are entries.
  const open: (number | "box")[] = [];
  for (const { n, text } of bodyLines(source)) {
    const word = text.split(/\s+/)[0].toLowerCase();
    if (word === "participant" || word === "actor") meet([text.split(/\s+/)[1]], n);
    else if (word === "box") open.push("box");
    else if (word === "end") {
      const opened = open.pop();
      if (opened !== "box") entries.push(opened ?? n);
    } else if (QUIET.test(text)) continue;
    else if (BLOCK.test(text)) {
      open.push(n);
      entries.push(n);
    } else {
      // A message, a note, an activation, `else`, `and`, `option` or `autonumber`: one entry; an arrow with `+` or `-`
      // activates or deactivates too, a second entry.
      entries.push(n);
      const head = text.split(":")[0];
      const arrow = head.match(ARROW);
      if (arrow) {
        if (arrow[2]) entries.push(n);
        meet([head.slice(0, arrow.index).trim(), head.slice(arrow.index! + arrow[0].length).trim()], n);
      } else if (word === "note") meet(head.replace(/^note\s+(left of|right of|over)\s+/i, "").split(",").map((id) => id.trim()), n);
    }
  }
  return { entries, participants };
}

/** A flowchart line's names, without its labels: quoted text, `|edge labels|` and what shapes' brackets hold. */
function names(text: string): Set<string> {
  let bare = text.replace(/"[^"]*"/g, "").replace(/\|[^|]*\|/g, "");
  for (let before = ""; before !== bare;) {
    before = bare;
    bare = bare.replace(/\[[^[\]]*\]|\([^()]*\)|\{[^{}]*\}|(?<=\w)>[^\]]*\]/g, " ");
  }
  return new Set(bare.match(/\w+/g) ?? []);
}

const STYLING = /^(style|classdef|class|linkstyle|click)\b/i;

/**
 * A flowchart's lines: each node's, the first that names it; each edge's, in Mermaid's order, the first line from the
 * previous edge's that names both its ends; each subgraph's, its `subgraph` line.
 */
export function flowchartLines(source: string, edges: readonly { start: string; end: string }[]):
  { node(id: string): number | undefined; edges: number[]; subgraph(id: string): number | undefined } {
  const lines = bodyLines(source).filter(({ text }) => !STYLING.test(text)).map(({ n, text }) => ({ n, text, names: names(text) }));
  let from = 0;
  const edgeLines = edges.map(({ start, end }) => {
    const at = lines.findIndex((line, i) => i >= from && line.names.has(start) && line.names.has(end));
    if (at < 0) return lines.find((line) => line.names.has(start) || line.names.has(end))?.n ?? lines.at(-1)?.n ?? 1;
    from = at;
    return lines[at].n;
  });
  return {
    node: (id) => lines.find((line) => line.names.has(id))?.n,
    edges: edgeLines,
    subgraph: (id) => lines.find(({ text }) => new RegExp(`^subgraph\\s+${id.replace(/\W/g, "\\$&")}\\b`).test(text))?.n,
  };
}

/** What a diagram's beats need of Mermaid's parse: a sequence diagram's message list, a flowchart's edges and nodes. */
export interface DiagramDb {
  getMessages?(): unknown[];
  getEdges?(): { start: string; end: string; id: string }[];
  getVertices?(): Map<string, { domId: string }>;
  getSubGraphs?(): { id: string; nodes: string[] }[];
}

/**
 * The source line each part of the diagram shows from, by what Mermaid marks it with: a sequence diagram's entries
 * (`i<n>`) and participants, a flowchart's edges, nodes (by `domId`) and subgraphs. Throws when a sequence diagram's
 * lines don't give Mermaid's entries one for one.
 */
export function diagramLines(source: string, db: DiagramDb): { type: "sequence" | "flowchart"; lines: Map<string, number> } {
  const lines = new Map<string, number>();
  if (db.getMessages) {
    const { entries, participants } = sequenceLines(source);
    const listed = db.getMessages().length;
    if (listed !== entries.length) {
      throw new Error(`beats can't follow this sequence diagram's lines: Mermaid lists ${listed} messages, notes and blocks, its lines give ${entries.length}`);
    }
    entries.forEach((line, i) => lines.set(`i${i}`, line));
    for (const [id, line] of participants) lines.set(`actor:${id}`, line);
    return { type: "sequence", lines };
  }
  const edges = db.getEdges?.() ?? [];
  const found = flowchartLines(source, edges);
  edges.forEach((edge, i) => lines.set(`edge:${edge.id}`, found.edges[i]));
  for (const [id, vertex] of db.getVertices?.() ?? []) {
    const line = found.node(id);
    if (line !== undefined) lines.set(`node:${vertex.domId}`, line);
  }
  for (const { id, nodes } of db.getSubGraphs?.() ?? []) {
    const line = found.subgraph(id) ?? Math.min(...nodes.map((node) => found.node(node) ?? Infinity));
    if (Number.isFinite(line)) lines.set(`subgraph:${id}`, line);
  }
  return { type: "flowchart", lines };
}

/** The first beat that shows nothing new: none of its lines draws a part; -1 when each shows something. */
export function emptyBeat(partLines: Iterable<number>, throughs: readonly (number | undefined)[]): number {
  const shown = new Set([...partLines].map((line) => beatOfLine(line, throughs)));
  return throughs.findIndex((_, i) => !shown.has(i));
}
