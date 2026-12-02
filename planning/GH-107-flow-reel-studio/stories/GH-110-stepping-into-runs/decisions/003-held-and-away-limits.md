# 003: Two limits, `limits.held` and `limits.away`, then `stopped`

**Date:** 2026-11-29 (decided alone)

**Decision:** **`limits.held` (minutes, 15 by default) is how long a held run waits for a person: a hold from the
studio, and an interrupt with no `timeout`. `limits.away` (5) is how long it waits once its controlling client is
gone.** Past either, the run is `stopped` (epic decision 016), frees the heavy-work turn, and `resume` goes on from
the gate's phase. Held time doesn't count towards the phase limits (epic decision 031).

- **Why:** they sit with the other limits (GH-118), in both configuration levels (GH-111), and need no new section.
