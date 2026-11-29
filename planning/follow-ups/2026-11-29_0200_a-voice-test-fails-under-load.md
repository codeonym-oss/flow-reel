---
status: open
from: agent
found-while: GH-170
resolved-by:
---

# A cloud voice test fails when the machine is busy

test/unit/voice-client.test.ts "voices a few comments at a time" failed once in a full unit run
(2026-11-28, rebasing GH-170) and passed 3 times alone. It likely depends on timing. Fixing it
means finding what it waits on and making that wait explicit.
