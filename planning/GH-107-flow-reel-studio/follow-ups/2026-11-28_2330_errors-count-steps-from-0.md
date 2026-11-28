---
status: done
from: agent
found-while: GH-170
resolved-by: GH-176
---

# Errors count a script's steps from 0, the studio from 1

A failed step's error said `step 1 ("Save it.") failed` for the second step of a script, while `compose`'s progress
lines and the studio's run page call it step 2. The page-still-loading warning, the voice errors and the capture check
printed the step's index the same way. Fixed in GH-176: every message counts from 1; the `index` in files stays.
