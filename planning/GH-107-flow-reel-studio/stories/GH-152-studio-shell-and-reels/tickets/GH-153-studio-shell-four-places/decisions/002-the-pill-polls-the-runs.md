# 002: The running run's pill reads the runs list

**Date:** 2026-11-28 (decided alone)

**Decision:** **the pill asks `/api/runs` every 2 seconds** like every list (GH-135 decision 001) and shows the run going
on in the chosen project: its script, its phase and how long it has run, and how many runs wait. With several going on,
the oldest. It opens the run. "Time left" is not shown: nothing estimates it yet.

- **Why:** no new interface; 2 seconds is how fast every other list in the studio learns of a run.
