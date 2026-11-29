# 001: A comment with no voice stays on screen long enough to read its caption

**Date:** 2026-11-29 (decided alone)

**Decision:** **a comment without a clip holds its step for 15 characters a second, and at least 1.5 seconds**, as a
spoken comment holds for its clip. `readingMs` in `src/composer/timeline.ts` is the one place that says so.

- **Why:** without it, a silent caption lasts only as long as its action, often too short to read. 15 characters a
  second is the usual subtitle pace.
- **Rejected:** a setting for the pace. Nobody asked for one.
