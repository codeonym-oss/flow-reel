# 002: A reel's state comes from its script and its checks

**Date:** 2026-11-28 (decided alone; takes up GH-152 decision 004)

**Question:** what does a reel's state say once checks exist?

**Decision:** worked out each time from what the studio already lists, newest fact first:

- **Last run failed:** the script's last compose failed (as today).
- **Script changed:** its SHA-256 differs from the reel's manifest (as today).
- **App changed:** the script is unchanged, and its last check, made after the reel, failed.
- **Current:** the script is unchanged, and a check after the reel, or the reel itself, worked in the last 7 days.
- **Not checked:** the script is unchanged, and nothing worked in the last 7 days.

The 7 days are fixed here; the Settings screen (GH-111) makes them a setting.

- **Why:** "current" promises only what was seen (GH-152 decision 004). A reel is checked when it is made, so a new
  reel is current.
- **Not chosen:** storing the state: it would go stale beside the runs it comes from.
