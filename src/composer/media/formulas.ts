// A formula's TeX is checked where the script calls card.formula (GH-265), with KaTeX bundled for Node in dist/checks/
// by `npm run build`; it loads the first time a script draws a formula.
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

/** The built formula check, dist/checks/formula.js in the image (GH-290), from here in src/ or in dist/ alike. */
const CHECK = join(fileURLToPath(new URL("../../../", import.meta.url)), "dist", "checks", "formula.js");
let check: Promise<(tex: string) => void> | undefined;

/** Fails with KaTeX's message when a formula isn't TeX KaTeX can draw. */
export async function checkFormulas(formulas: readonly string[]): Promise<void> {
  check ??= import(pathToFileURL(CHECK).href).then((m: { checkTex: (tex: string) => void }) => m.checkTex);
  const tex = await check;
  for (const formula of formulas) {
    try { tex(formula); } catch (error) { throw new Error(`card.formula(): ${(error as Error).message}`); }
  }
}
