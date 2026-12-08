// Checks a diagram's Mermaid text in Node, where the script calls card.diagram (GH-247 decision 002), so a typo stops
// a compose in its record phase rather than at render; with beats (GH-324), that each beat shows something. Built by
// vite.checks.config.ts into dist/checks/.
import mermaid from "mermaid";
import { type DiagramDb, diagramLines, emptyBeat } from "../src/composer/cards/beats.ts";

/**
 * Throws Mermaid's message, which names the line, when the text isn't a diagram Mermaid can draw; with beats, when
 * their lines can't be followed or a beat's lines draw nothing.
 */
export async function checkMermaid(text: string, throughs?: (number | undefined)[]): Promise<void> {
  await mermaid.parse(text);
  if (!throughs) return;
  const { db } = await mermaid.mermaidAPI.getDiagramFromText(text);
  // Mermaid types the db per diagram as a bag of optional methods; beats reads the few it needs.
  const { lines } = diagramLines(text, db as DiagramDb);
  const empty = emptyBeat(lines.values(), throughs);
  if (empty < 0) return;
  const from = empty === 0 ? "the start" : `line ${throughs[empty - 1]! + 1}`;
  throw new Error(`beats[${empty}] shows nothing new: from ${from} to ${throughs[empty] === undefined ? "the end" : `line ${throughs[empty]}`}, no line draws a part`);
}
