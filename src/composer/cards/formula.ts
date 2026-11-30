// The formula card (GH-265): TeX formulas, from the script or a file in the scripts folder, drawn by KaTeX in the
// card's theme, one after another. Its props are checked where the script calls `card.formula`; the record phase
// checks the TeX (src/composer/media/formulas.ts), and the card runtime (card-runtime/formula.ts) draws it.
import type { ScriptFiles } from "./brand.ts";
import type { CardFile } from "./catalog.ts";
import { esc } from "./page.ts";
import { cardSource } from "./source.ts";

export const FORMULA_REVEALS = ["build", "none"] as const;
const KEYS = ["formula", "file", "reveal", "kicker", "title"];
/** At most this many formulas on one card, so each stays readable. */
export const MOST_FORMULAS = 6;

/** A formula card's props once checked: one formula per line of the card. */
export interface FormulaProps {
  formulas: string[];
  reveal: typeof FORMULA_REVEALS[number];
  kicker?: string;
  title?: string;
}

/** Checks `card.formula`'s props, reading a file it names, and returns them with the file's hash. */
export function checkFormula(value: unknown, scripts: ScriptFiles, extra: readonly string[]): { props: FormulaProps; files: CardFile[] } {
  const word = "card.formula()";
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error(`${word} takes an object, as in card.formula({ formula: "E = mc^2" }) or card.formula({ file: "formulas/cost.tex" })`);
  }
  const v = value as Record<string, unknown>;
  const known = [...KEYS, ...extra];
  const unknown = Object.keys(v).find((key) => !known.includes(key));
  if (unknown) throw new Error(`${word}: unknown prop ${JSON.stringify(unknown)}; it takes ${known.join(", ")}`);
  const { text, files } = cardSource(v, "formula", scripts, word);
  // A blank line starts the next formula.
  const formulas = text.replace(/\r\n?/g, "\n").split(/\n[ \t]*\n/).map((one) => one.trim()).filter(Boolean);
  if (!formulas.length) throw new Error(`${word}: the formula is empty`);
  if (formulas.length > MOST_FORMULAS) throw new Error(`${word}: at most ${MOST_FORMULAS} formulas, separated by blank lines; got ${formulas.length}`);
  if (v.reveal !== undefined && !FORMULA_REVEALS.includes(v.reveal as FormulaProps["reveal"])) {
    throw new Error(`${word}: reveal must be ${FORMULA_REVEALS.map((r) => JSON.stringify(r)).join(" or ")}, got ${JSON.stringify(v.reveal)}`);
  }
  for (const key of ["kicker", "title"]) {
    if (v[key] !== undefined && (typeof v[key] !== "string" || !(v[key] as string).trim())) {
      throw new Error(`${word}: ${key} must be non-empty text, got ${JSON.stringify(v[key])}`);
    }
  }
  const props: FormulaProps = {
    formulas, reveal: (v.reveal as FormulaProps["reveal"] | undefined) ?? "build",
    ...(v.kicker ? { kicker: v.kicker as string } : {}), ...(v.title ? { title: v.title as string } : {}),
  };
  return { props, files };
}

/** The formula card's page body; the card runtime draws the formulas into `#fr-formula` and says when it is ready. */
export function formulaBody(p: Record<string, unknown>): string {
  const words = p.kicker || p.title ? `<div class="fr-stack" style="gap:1rem">${p.kicker ? `<span class="fr-kicker fr-enter">${esc(p.kicker)}</span>` : ""}
${p.title ? `<h1 class="fr-title fr-title-m fr-enter fr-d1">${esc(p.title)}</h1>` : ""}</div>` : "";
  return `<link rel="stylesheet" href="/fr/runtime/formula.css"><style>
#fr-formula{flex:1;min-height:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:.9em;
  color:var(--fr-fg);font-size:64px;line-height:1.2;white-space:nowrap}
#fr-formula .katex{font-size:1em}
#fr-formula .katex-display{margin:0}
</style><div class="fr-card" style="padding:${words ? "4.4rem" : "4rem"} 7rem 4rem;justify-content:flex-start;gap:2.6rem">${words}
<div id="fr-formula"></div></div>
<script type="module" src="/fr/runtime/formula.js"></script>`;
}
