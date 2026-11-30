# GH-265 implementation

1. `src/composer/cards/formula.ts`: `checkFormula` (TeX from `formula` or a `.tex` `file`, a blank line between
   formulas, at most six) and `formulaBody`; wired in `words.ts`, `catalog.ts`, `CARD_WORDS` and `FormulaCard` in
   `src/index.ts`. → check: `test/unit/formula-card.test.ts`.
2. `card-runtime/formula.ts`: KaTeX draws each formula, shrinks the stack to fit, reveals one after another. KaTeX's
   stylesheet is built into `dist/cards/formula.css` with its WOFF2 fonts inlined (WOFF and TTF dropped); the card
   origin serves `.css` from the runtime. → check: local paint in both themes, `test/e2e/cards.test.ts`.
3. `card-runtime/formula-check.ts`, built into `dist/checks/formula.js` (`vite.diagram-check.config.ts` became
   `vite.checks.config.ts`), and `src/composer/media/formulas.ts`, called by the record phase. → check: unit.
4. Docs: the cards guide. The plugin's language reference follows in a plugin-only pull request.

Cost: `dist/cards/formula.css` is about 370 kB, `dist/checks/` gains about 260 kB of KaTeX.
