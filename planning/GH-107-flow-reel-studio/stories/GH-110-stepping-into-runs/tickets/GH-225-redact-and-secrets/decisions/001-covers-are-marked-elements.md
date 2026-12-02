# 001: a cover is a marked element under a style sheet, marked again as the page changes

**Date:** 2026-11-29 (decided alone)

**Decision:** **`redact` marks each element its locator matches with `data-flow-reel-redact`, and a style sheet in
that element's document covers it: `"block"` turns it and all inside it black, `"blur"` blurs it. The page asks for
its elements to be marked again on every change (a mutation observer and a binding), and a new document, or an element
added to one, stays hidden until they are.**

**Why:** a Playwright locator can't be matched in the page by the page itself, so the marking is done from the
script's process; the style sheet then follows the element through scrolling, resizing and updates for free, and
covers whatever is inside it at once. An element the page adds is seen before it is painted, and kept hidden until the
marking after it is done: in a page with covers, new content shows about a frame late, and a cover's content never
shows (the e2e test caught one frame of an added element before this). Left: an element already there whose text
changes so that it matches now shows until it is marked; redact a container for that.

**Considered:** polling (a longer gap, and work all the time); covering in the render (the recording, the live picture
and the stills would hold it, which story decision 006 rules out).
