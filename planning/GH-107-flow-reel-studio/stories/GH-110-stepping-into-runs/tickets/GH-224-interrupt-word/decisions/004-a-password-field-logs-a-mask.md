# 004: typing into a password field logs a mask

**Date:** 2026-11-29 (decided alone, found by the e2e)

**Decision:** **When a script types into a password field, the typing event in the cues, the plan and the reel's
`events.json` holds a mask, not the text: each character as `*`, or `•` when Playwright types it another way.**

**Why:** an interrupt's `secret` value is never written, but a script naturally fills it into a password field, and
the typing event kept the text: the value reached the reel, which is shared. Everything that reads the event's text
needs only its length and which characters Playwright types as keys (the typing sounds and the zoom's timing), and
the mask keeps both.

**Considered:** masking only values that came from an interrupt (the adapter can't tell where a string came from);
dropping the text and keeping its length (the sounds need to know which characters are typed as keys).
