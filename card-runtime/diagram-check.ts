// Checks a diagram's Mermaid text in Node, where the script calls card.diagram (GH-247 decision 002), so a typo stops
// a compose in its record phase rather than at render. Built by vite.diagram-check.config.ts into dist/checks/.
import mermaid from "mermaid";

/** Throws Mermaid's message, which names the line, when the text isn't a diagram Mermaid can draw. */
export async function checkMermaid(text: string): Promise<void> {
  await mermaid.parse(text);
}
