# 003: A failed step keeps what the page showed

**Date:** 2026-11-28 (decided alone; takes up the epic follow-up "a failed recording keeps no step pictures")

**Question:** what does a run keep when a step fails in the app?

**Decision:** **the page at that moment:** a picture of it, the step and the line of the script that failed, the
target the step waited for, and the elements of the same role on the page with their names and boxes. It is a result
of the failed phase (record or check), written by the integration before the session closes. The run's page shows it
under "What the app showed".

- **Why:** a failure in the app is understood by seeing the page; today the capture is dropped and nothing is left.
- **Not chosen:** keeping the failed recording: large, and a check has none.
