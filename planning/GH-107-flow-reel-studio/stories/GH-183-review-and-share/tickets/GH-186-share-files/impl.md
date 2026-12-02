# GH-186: implementation

1. `CONTEXT.md`: **Export**. → check: defined before code uses it.
2. `src/studio/exports.ts`: `markdown`, `exportMarkdown`, `exportsOf`. → check: unit tests (shape, escaping, older).
3. `GET /api/exports`, `POST /api/exports`. → check: typecheck; by hand.
4. `flow-reel export <script> --md`. → check: by hand: writes the file; no flag is wrong usage (exit 2).
5. Web: the Share tab. → check: by hand: downloads answer, the Markdown is written, the folder's path copied.
6. Docs: the reels guide, the CLI reference.
