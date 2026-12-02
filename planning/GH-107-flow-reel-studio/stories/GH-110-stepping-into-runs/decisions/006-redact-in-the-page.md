# 006: `redact` draws a block or a blur in the page, and keeps it there

**Date:** 2026-11-29 (decided alone)

**Decision:** **`locator.redact({ style })`, `"block"` (the default) or `"blur"`, covers every element the locator
matches, in that element's own frame, for the rest of the run.** The cover is drawn in the page before capture, kept
over the element through scrolling, resizing and updates, and over elements that match later.

- **Why:** a locator already names elements in frames; drawing before capture means nothing to hide afterwards, and
  the live picture never shows it either.
- **Not chosen:** blurring in the render (the recording, the live picture and the stills would hold the data).
