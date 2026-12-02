# 004: A card page says when it is ready with `window.flowReelReady`

**Date:** 2026-11-29 (decided alone, after a prototype in the composer image: Mermaid's layout waits on a timer, which
the frozen clock never fires)

**Question:** how does the painter wait for a card that lays itself out asynchronously?

**Decision:** **a page may set `window.flowReelReady` to a promise. The painter moves the frozen clock on in 16 ms
steps until it settles, then paints from time 0. If it rejects, the render fails with its message; if it hasn't settled
after 30 s, the render fails saying so.** Built-in cards use it, and so can custom cards.

- **Why:** the page's own clock stays frozen and moves only as far as the layout needs, so frames stay reproducible; one
  documented hook serves built-in and custom cards alike.
- **Not chosen:** letting real time run until ready (timers would differ from run to run); drawing diagrams in a
  separate page and pasting the SVG (a second path through the painter for one kind of card).
