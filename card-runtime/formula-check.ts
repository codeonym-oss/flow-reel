// Checks a formula's TeX in Node, where the script calls card.formula (GH-265), so a typo stops a compose in its record
// phase rather than at render. Built by vite.checks.config.ts into dist/checks/.
import katex from "katex";

/** Throws KaTeX's message, which says where in the formula it stopped, when KaTeX can't draw the TeX. */
export function checkTex(tex: string): void {
  katex.renderToString(tex, { displayMode: true, throwOnError: true });
}
