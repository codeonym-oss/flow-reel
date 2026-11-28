# 001: A reel's app answers when its script's `url` answers; the last batch is kept per workspace

**Date:** 2026-11-28 (decided alone, ticket pass)

**Question:** how is "the app answers" asked, and what does Home read?

**Decision:**

- The studio reads the script's `url` option from its text and asks it with a GET, 5 s at most: any HTTP answer
  counts. A script whose `url` isn't written as text is checked all the same.
- Only scripts with a reel are checked, as "Check all now" does. The checks start one after the other, from
  `schedule`, and take turns at heavy work.
- `week` means Mondays. The time is this computer's, as Node reads it.
- What a batch started and skipped is kept in the workspace's data folder, `checks.json`; Home reads it with the runs'
  states: "14 of 15 still work, invite-team doesn't", and the skipped ones.

- **Why:** asking the host is what a person would do before a check; importing the script on the host would run code
  outside the composer's container.
