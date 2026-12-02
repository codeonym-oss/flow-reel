# 007: What is typed by hand, into a password or redacted field, or as a secret input, is never written

**Date:** 2026-11-29 (decided alone)

**Decision:**

- **By hand while held:** input events go from the studio to the display and nowhere else: not the journal, the
  event log, the run's log or the studio's.
- **By the script into a password or redacted field:** the event log keeps the typing's place and length, not its
  text.
- **An `input: "secret"` value:** kept in memory, returned to the script, typed by it only into password or redacted
  fields; typing it elsewhere fails the run, naming the field.
- **Checked by a test** that searches a run's folder, its log and the reel for the typed values.
