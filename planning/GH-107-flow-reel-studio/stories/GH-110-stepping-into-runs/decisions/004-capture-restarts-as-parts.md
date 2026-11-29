# 004: A hold while recording ends the capture's part; going on starts the next part

**Date:** 2026-11-29 (decided alone)

**Decision:** **a recording is one or more parts, `capture-1.mp4`, `capture-2.mp4`, …, each with its own marker
flash and offset; the record phase's result lists them, and the render joins them in order, each cut at its
marker.** A recording with no hold is one part, as today.

- **Why:** epic decision 018, written as a file shape the later phases can rely on.
- **Open for ticket 3:** whether the record's events move to one timeline at the join, or keep a part index.
