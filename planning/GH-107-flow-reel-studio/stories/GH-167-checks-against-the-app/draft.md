# Checks against the app

## Goal

A reel shows an app at one moment. When the app changes, its labels and screens move on while the reel doesn't, and
nobody knows until someone watches it. This story lets flow-reel check that a reel still shows what users see: it
replays the script's steps in the app, with no voice and no video, when asked, or each night where a workspace turns that on, says which reels are
current and which the app has outgrown, and proposes the fix to try when a step fails.

## What it delivers

- **A check** (decision 001): a run whose only phase replays the steps in the app. `flow-reel check <script>`, or
  from the studio. About the script's own length.
- **A reel's state** (002): current, script changed, app changed, not checked, last run failed, on Reels, a reel's
  page and Home.
- **What the page showed** (003): a failed step, in a check or a compose, keeps a picture of the page and the
  elements near what it looked for.
- **A fix to try** (004): the line of the script before and after, to copy to an agent; never applied by flow-reel.
- **Checks on a schedule** (005, 006): each night or week while the studio runs, off until `flow-reel.json` turns them on.

## Rules every ticket keeps

- Every epic rule: one engine, scripts only in containers, nothing unfinished in the project.
- **A check is a run** (001): no second queue, history or page.
- **The state is worked out, never stored** (002).
- **flow-reel never edits a script** (004).
- **"check" is a word of `CONTEXT.md`** before any code says it: a check, the check phase, current, app changed.
- The Settings screen is GH-111's: this story's settings are keys in `flow-reel.json`.

## Tickets, in the order they ship

1. #168 A check: a script's steps in the app, with no voice or video.
2. #169 A reel is current, or its app changed.
3. #170 A failed step keeps what the page showed.
4. #171 A failed step comes with a fix to try.
5. #172 Checks every night.

Decisions 001 to 006.
