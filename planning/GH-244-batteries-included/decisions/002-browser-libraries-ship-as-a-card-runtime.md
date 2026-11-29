# 002: Browser libraries ship bundled in a card runtime, not as dependencies

**Date:** 2026-11-29 (decided alone)

**Question:** how do heavy libraries a card draws with (Mermaid, a highlighter) reach the card page?

**Decision:** **they are development dependencies, bundled at build time into `dist/cards/`, which the card origin
serves under `/fr/runtime/`.** Nothing is fetched at render time, and installing flow-reel doesn't install them.

- **Why:** Mermaid's package is 130 MB unpacked; as a dependency every `npm install flow-reel` would pay for it. The
  bundle is a few MB and needs no network, like the bundled fonts.
- **Not chosen:** runtime dependencies (size); a CDN (no network at render, GH-76 decision 003); vendoring the
  libraries' files into the repository (unreviewable diffs, no lock).
