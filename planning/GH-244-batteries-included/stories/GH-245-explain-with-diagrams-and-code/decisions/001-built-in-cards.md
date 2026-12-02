# 001: Diagrams, code, charts and terminals are built-in cards

**Date:** 2026-11-29 (decided alone; the person asked for "the diagrams (like mermaid diagrams) animated" and "codeblocks")

**Question:** are they cards, overlays, or a new kind of word?

**Decision:** **built-in cards: `card.code`, `card.diagram`, `card.chart` and `card.terminal`.** The app stops, the
card explains, the app resumes, as for every card.

- **Why:** an explanation needs the whole screen and the person's attention; cards already have themes, transitions,
  timing by comment and a painter that draws HTML on a frozen clock.
- **Not chosen:** overlays over the running app (too small to read code or a diagram); a new word family (more to learn
  for the same result).
