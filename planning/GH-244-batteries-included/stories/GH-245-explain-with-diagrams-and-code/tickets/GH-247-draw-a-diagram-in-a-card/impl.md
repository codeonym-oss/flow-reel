# GH-247 implementation

1. `src/composer/cards/source.ts`: the text-or-file reading shared with the code card. → check: code card units.
2. `src/composer/cards/diagram.ts`: `checkDiagram` (`diagram` or `file`, `reveal: "build" | "none"`, `kicker`,
   `title`) and `diagramBody`. → check: `test/unit/diagram-card.test.ts`.
3. Wiring: `diagram` in `CARD_WORDS`, `KINDS`, `card.diagram`, `DiagramCard` in `src/index.ts`. → check: typecheck.
4. `card-runtime/diagram.ts`: Mermaid with the card's theme as theme variables and `deterministicIds`; parts built in
   reading order (decision 001); a parse error rejects `window.flowReelReady`. → check: e2e frames of a flowchart (ink)
   and a sequence diagram (paper), the same frames twice, and a syntax error naming its line.
5. The early check (decision 002): `card-runtime/diagram-check.ts` bundled for Node by `vite.diagram-check.config.ts`
   into `dist/checks/`; `src/composer/media/diagrams.ts` loads it; the record phase awaits it for `card.diagram`.
   → check: e2e, a compose with a typo fails naming line 3, before voicing.
6. Docs: the cards guide, CONTEXT.md.

Risk: Mermaid adds about 8 MB to the card runtime.
