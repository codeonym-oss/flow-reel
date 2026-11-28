# 001: A reel's state is worked out in the page, from its reel and its last check

**Date:** 2026-11-28 (decided alone, ticket pass)

**Question:** where is a reel's state worked out, and from what?

**Decision:** the scripts view gives each script its last composes (`runs`, checks left out) and its last check
(`check`) apart. `web/src/reels.ts` works the state out from them, in this order:

1. its last compose failed: **Last run failed**;
2. its script changed since the reel: **Script changed**;
3. its last check started after the reel was made, and failed: **App changed**, with the step that failed;
4. its steps worked in the app in the last 7 days, at that check or when the reel was made: **Current**;
5. else **Not checked** since then.

A check from before the reel says nothing of it. The first three need a person; the last two don't.

- **Why:** the state is a fact of data the studio already reads; keeping it out of the server keeps the API what it
  holds, and lets Home and Reels share one function. Composes and checks apart keep "last run failed" a compose's.
- **The 7 days** are a constant until Settings (GH-111) makes them a setting.
