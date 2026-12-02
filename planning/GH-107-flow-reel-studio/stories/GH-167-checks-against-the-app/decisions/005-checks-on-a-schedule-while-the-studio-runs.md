# 005: Checks on a schedule, run by the studio while it runs

**Date:** 2026-11-28 (decided alone)

**Question:** who starts the nightly checks, and how are they set?

**Decision:** the studio's server, while it runs, checks every script of a workspace at the time its `flow-reel.json`
says: `"checks": { "every": "night" | "week" | "never", "at": "02:00" }`, every night at 02:00 by default. A script
whose app doesn't answer is skipped, and Home says so. A time missed while the studio was closed is not caught up:
"Check all now" does it. The Settings screen (GH-111) edits the key later.

- **Why:** no scheduler to install on three systems; the studio is where the result is read.
- **Not chosen:** the system's scheduler (cron, launchd, Task Scheduler): three installs to keep right. Catching up at
  start: a batch of checks would take the turns of the compose the person opened the studio for.
