# 001: The last good run is the script's reel; a fix replaces the name on the failed line

**Date:** 2026-11-28 (decided alone, ticket pass)

**Question:** what is "the script's last good run", and how is the line after made?

**Decision:**

- The last good run is the script's **reel**: its `events.json` keeps each click and typing with its target and box.
  The element now where that target's box was, among those of its role, is the proposal; else the name nearest the
  old one (edit distance at most half its length, and at least 2).
- The line is the failed step's line in the run's own copy of the script. The line after replaces the old name, as a
  quoted string, with the new one; when the line doesn't hold it as text, only the line before and the new name are
  shown.
- "It's a bug in the app" writes `verdict.json` in the failed check's run folder; the reel's state then ignores that
  check. "Open the script" goes to the reel's page.
- The studio reads it at `GET /api/fix?run=`; `POST /api/runs/app-bug` takes the verdict.

- **Why:** the reel is the one run of a script that is always kept while it matters, and its targets are what the
  script looked for when it worked.
