# 003: a secret is typed only into a password or redacted field, and such typing logs a mask

**Date:** 2026-11-29 (decided alone)

**Decision:** **Typing into a password field or a redacted one logs a mask (GH-224 decision 004, now for redacted
fields too). A value answered to a `secret` interrupt is kept in memory, and a script that types it into any other
field fails the step, naming the field. A failed run's list of elements on screen leaves redacted ones out.**
