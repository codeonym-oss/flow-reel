# GH-246 implementation

1. `src/composer/cards/code.ts`: `checkCode` (props, file read and hashed, `lines`, language from the prop or the
   file's ending, `highlight`, `reveal`) and `codeBody` (the window, the syntax colours per light or dark theme).
   → check: `test/unit/code-card.test.ts`.
2. `src/composer/cards/languages.ts`: Shiki's language ids and aliases. → check: the drift test against
   `shiki/langs`.
3. Wiring: `code` in `CARD_WORDS`, `KINDS`, `card.code` in words.ts, `CodeCard` in `src/index.ts`; `enterMs` in the
   page context. → check: typecheck.
4. `card-runtime/code.ts` and `page.ts`: Shiki core with the JavaScript regex engine and a CSS-variables theme;
   lines revealed with Web Animations; `type` clips each line in steps behind a caret; the code scaled to fit.
   → check: e2e frames in ink, paper and ocean.
5. Painter: `window.flowReelReady` waited on by stepping the frozen clock 16 ms; a rejection or 30 s fails the card,
   named. → check: e2e `ready.html` and `refuses.html`.
6. CI path filter takes `card-runtime/` and its Vite config. Docs: the cards guide, CONTEXT.md (code card, card
   runtime).

Risk: the runtime bundle adds about 9 MB to the image.
