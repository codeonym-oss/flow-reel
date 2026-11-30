# 001: Charts are SVG written in Node, grown by CSS

Decided alone, 2026-11-30.

**Decision:** the chart card's body is an SVG the composer writes from the props, animated with CSS (bars scale from
their baseline, lines and slices draw by their dashes), timed from the page context. No card runtime code and no chart
library.

- **Why:** three kinds of chart need no library; the frames depend only on the props, and nothing waits on the page.
- **Not chosen:** a chart library in the card runtime (megabytes for three shapes, and a readiness wait).
