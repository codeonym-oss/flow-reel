// A diagram's Mermaid text is checked where the script calls card.diagram (GH-247 decision 002), with Mermaid's parser
// bundled for Node in dist/checks/ by `npm run build`; it loads the first time a script draws a diagram.
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

/** The built diagram check, dist/checks/diagram.js in the image (GH-290), from here in src/ or in dist/ alike. */
const CHECK = join(fileURLToPath(new URL("../../../", import.meta.url)), "dist", "checks", "diagram.js");
type Check = (text: string, throughs?: (number | undefined)[]) => Promise<void>;
let check: Promise<Check> | undefined;

/**
 * Fails with Mermaid's message, which names the line, when the text isn't a diagram Mermaid can draw; with beats
 * (their `through` lines, GH-324), when a beat would show nothing.
 */
export async function checkDiagram(text: string, throughs?: (number | undefined)[]): Promise<void> {
  check ??= import(pathToFileURL(CHECK).href).then((m: { checkMermaid: Check }) => m.checkMermaid);
  try {
    await (await check)(text, throughs);
  } catch (error) {
    throw new Error(`card.diagram(): ${(error as Error).message}`);
  }
}
