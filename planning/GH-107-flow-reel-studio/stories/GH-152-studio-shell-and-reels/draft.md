# The studio, by what you need

## Goal

A person opens the studio and sees at once what needs them, the run going now, and their reels. Everything is grouped by
how often it is needed: every visit on top, now and then folded, once in Settings (decision 001).

## What it delivers

- **The shell:** a side bar of four places (Home, Reels, Runs, Settings), a project switcher that replaces the
  Workspaces screen, and the running run always in the top bar (decision 003).
- **Reels:** the reels that need you first, then the others, then the scripts with no reel yet; one or several
  recomposed at once.
- **A reel:** the player and the transcript, its script with what changed since the reel, its files.
- **Home:** "Needs you" (worked out, never stored, decision 005), the reels made lately, what happened since the last
  visit, and the health of the last 14 days, folded.
- **Runs:** now, waiting, the history, and the trends, folded.
- **A run:** while it runs, the app and the step; once it failed, what went wrong first.

## Rules every ticket keeps

- The design is `prototypes/product-mockup/` (decision 001), in dark and light; one primary action per screen.
- A reel's state is only what is known: "Last run failed", "Script changed", "No reel yet" (decision 004). The word
  "current" waits for the checks story.
- Everything GH-109 settled still holds: a client of the run interface, the three locks, HTTP lists and one WebSocket
  per watched run, the shared types file, closing the studio never stops a run.
- A ticket that replaces a GH-109 screen removes it in the same pull request.

## Tickets, in the order they ship (decisions 006, 007)

1. The shell
2. Reels
3. A reel
4. Runs
5. Home
6. A run

## Done when

- From Home, a person finds every failed run, every reel whose script changed, and anything to clean, without opening
  another page.
- The running run is visible on every page.
- Nothing the GH-109 screens could do is lost: add a workspace, run, run again on save, watch, cancel, resume, replay,
  clean.
- The person approves each page, in light and in dark.

## Not part of this story

- Checks against the app, "current", "App changed" and the fix to try (the checks story).
- Review notes, versions, GIF and Markdown export (the review and share story).
- Settings (GH-111, GH-112), and search.
