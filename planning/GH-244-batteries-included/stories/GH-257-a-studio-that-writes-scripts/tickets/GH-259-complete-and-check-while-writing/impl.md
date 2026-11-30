# GH-259 implementation

1. `vite.config.ts`: the `virtual:script-types` module, built from `dist/**/*.d.ts` (flow-reel's public types, as the
   build's first step wrote them), Playwright's and Node's types, and TypeScript 6's library files; for the worker
   only. → check: the web build makes a separate worker chunk.
2. `web/src/language/worker.ts`: TypeScript 6's language service over the script and those files (bundler
   resolution, strict); completions, entry details, quick info and diagnostics; "cannot find module" for a script's
   own relative imports is left out. `protocol.ts` holds the messages. → check: typecheck.
3. `web/src/language/help.ts`: CodeMirror completion with each entry's docs, hover tooltips and a linter, in the
   studio's colours; the worker starts on the first question. → check: browser run.
4. Docs: the CLI reference's studio section; story decision 003's cost. → check: read.

Checked: browser run with every request outside the studio aborted: `card.` offers every card word with its docs, a
`card.terminal` with an unknown prop is underlined with TypeScript's message, and a hover shows `comment`'s docs.
