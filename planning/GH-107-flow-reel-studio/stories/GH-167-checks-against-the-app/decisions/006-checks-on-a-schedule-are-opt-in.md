# 006: Checks on a schedule are off until a workspace turns them on

**Date:** 2026-11-28 (asked of the person, who chose opt-in)

**Supersedes:** the default in 005 (every night at 02:00). The rest of 005 stands.

**Question:** should the studio check every workspace's reels each night unless told not to?

**Decision:** no. `checks.every` is `never` by default; a workspace turns the schedule on with
`"checks": { "every": "night" }` (or `week`), at 02:00 unless `at` says otherwise.

- **Why:** a check clicks and types in the app for real. A script pointed at a shared or live app would change its data
  every night without anyone asking; skipping only apps that don't answer doesn't prevent that.
- **Not chosen:** on by default with a warning in the docs: the harm happens before anyone reads them.
