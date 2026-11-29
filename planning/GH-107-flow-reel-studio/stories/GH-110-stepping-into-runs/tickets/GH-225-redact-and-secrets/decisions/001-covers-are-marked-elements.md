# 001: a cover is a marked element under a style sheet, marked again as the page changes

**Date:** 2026-11-29 (decided alone)

**Decision:** **`redact` marks each element its locator matches with `data-flow-reel-redact`, and a style sheet in
that element's document covers it: `"block"` turns it and all inside it black, `"blur"` blurs it. The page asks for
its elements to be marked again on every change (a mutation observer and a binding), and a new document stays hidden
until they are.**

**Why:** a Playwright locator can't be matched in the page by the page itself, so the marking is done from the
script's process; the style sheet then follows the element through scrolling, resizing and updates for free, and
covers whatever is inside it at once. Only an element that comes to match later waits for the round trip: it can
show for a frame. Redacting a container already there covers what appears inside it from its first frame.

**Considered:** polling (a longer gap, and work all the time); covering in the render (the recording, the live picture
and the stills would hold it, which story decision 006 rules out).
