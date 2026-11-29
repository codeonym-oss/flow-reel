# 003: A card's animation builds over the first part of its time, then holds

**Date:** 2026-11-29 (decided alone)

**Question:** how fast does a diagram, code or chart build, given that a card lasts 3 s or as long as its comment?

**Decision:** **the build spreads over the card's time from the end of its way in to 60% of its length, then the whole
thing holds.** A longer comment builds it more slowly; a short card builds it quickly. `reveal: "none"` shows it whole
from the start.

- **Why:** the viewer needs to see the finished picture while the comment ends; a fixed pace either cuts the build or
  leaves it waiting.
- **Not chosen:** a fixed time per element (a long file types for minutes); building over the whole card (the end shows
  for one frame).
