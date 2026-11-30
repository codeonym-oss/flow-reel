# 003: The editor's help runs in the browser, from what the package ships

**Date:** 2026-11-30 (decided alone)

**Decision:** CodeMirror 6 is the editor. Completion, hovers and errors come from a TypeScript language service in a
web worker, built into the studio's web app with flow-reel's public types and Playwright's. The language service is
TypeScript 6's (the last with a JavaScript API; the project builds with TypeScript 7, which has none), loaded only
when the editor opens.

- **Why:** it works offline, needs nothing installed in the person's project, and gives the same help an editor
  would, Playwright's API included.
- **Not chosen:** Monaco (heavier, and its own look against decision 024's score); a language server run by the
  studio's server (TypeScript 7's native server would be a platform binary in the package); completion written by
  hand from flow-reel's words (no Playwright, no errors).
- **Cost:** the worker is about 11 MB (the language service and the types), in the package's web app and loaded
  only when an editor opens (GH-259).
