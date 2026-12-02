# 001: The voice's answers are kept in the run's `spoken/` folder until the reel is made

**Date:** 2026-11-29 (decided alone)

**Question:** where does the run keep what the voice sent back, and how does a resume avoid asking again?

**Decision:** **each answer is written to `<run>/spoken/<step>.audio` as it came, with `<step>.json` beside it: the
comment, the voice that spoke it, and the sample rate when the audio is raw PCM.** An answer is reused when its comment
and voice match, so a run stopped while voicing asks only for the rest. The composer container reads `spoken/` (mounted
read-only, offline), converts each answer to the clip the reel uses, and writes `voice.json`. `spoken/` is one of a
run's heavy files, removed by `keepRuns` and `flow-reel clean` like the others.

- **Why:** the phase's result folder is made anew at each attempt, so it can't hold what an earlier attempt paid for.
- **Not chosen:** a phase of its own for speaking (a failure in the middle would lose every answer of that attempt).
