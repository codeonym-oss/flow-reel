# 001: The card runtime is a top-level folder, built by its own Vite config

Decided alone, 2026-11-29.

`card-runtime/` holds the browser code built-in cards draw with, one entry per card (`code.ts` first), with its own
`tsconfig.json` (DOM libraries) and `vite.card-runtime.config.ts`. `npm run build` bundles it into `dist/cards/`,
which the image already copies with `dist/`. The card origin serves it under `/fr/runtime/`; only `*.js` names, at
the top or in `chunks/`, are served.

Shiki's languages are split into chunks (8.9 MB in all), so a card loads only its own language.
