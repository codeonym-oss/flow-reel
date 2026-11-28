# 004: A reel's state says facts; "current" waits for checks

**Date:** 2026-11-28 (decided alone, from the side note on what "current" promises)

**Question:** what state does this story show for a reel, before checks against the app exist?

**Decision:** **only what is known:** "Last run failed", "Script changed" (its script's SHA-256 differs from the one in
the reel's manifest), "No reel yet", or nothing. The word "current" and the "App changed" state come with the checks
story, where "current" means: script unchanged, and its steps worked in the app at the last check.

- **Why:** without a check, a reel whose script is unchanged can still show screens that are gone. Calling it current
  would promise what flow-reel can't see.
- **Not chosen:** "current" for an unchanged script now, renamed later: a label that changes meaning teaches the wrong
  thing.
