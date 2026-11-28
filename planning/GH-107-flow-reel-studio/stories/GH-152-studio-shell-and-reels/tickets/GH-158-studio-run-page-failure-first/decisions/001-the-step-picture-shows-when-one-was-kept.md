# 001: A failed run shows its step's picture when one was kept

**Date:** 2026-11-28 (decided alone)

**Question:** a recording that fails keeps no step pictures. Does this ticket change the composer to keep them?

**Decision:** **no:** the page asks for the step's picture and shows it when the run kept one; otherwise it shows the
step and the reason. Keeping pictures from a failed recording is a follow-up at the epic
(`follow-ups/2026-11-28_1700_a-failed-recording-keeps-no-step-pictures.md`).

A failed or stopped run's page leads with one sentence (the phase and the first line of the reason), the step it
stopped at, and whether it can go on; the full reason, the phases, the steps with their times, then the log and the
journal folded. The Failures tab goes: that view says it first. Running and done runs keep the GH-109 layout.

- **Why:** the composer keeping a failed phase's files is its own change, with its own questions about cleaning them.
