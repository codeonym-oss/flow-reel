# Reels: the ones that need you first

## Problem

A reel is found through its script on the Scripts screen, and nothing says which reels need attention.

## Change

- A Reels page: "Need you" (last run failed, script changed), then the others, newest first, then "No reel yet" (the
  scripts without a reel).
- Each card: a still, the length, the state, why it needs you, and one action (See why, Recompose, Watch).
- Select several and recompose them; they take turns at heavy work as usual.
- "No reel yet": make the reel, and copy a request for your agent to write a new script.
- The state "Script changed" compares the script's SHA-256 with the reel manifest's (story decision 004).

## Done when

- Editing a script moves its reel to "Need you" as "Script changed" on the next load.
- A failed run moves its script's reel to "Need you" with the run's reason.
- Recomposing two reels starts two runs, the second waiting its turn.
- The Scripts screen's list is gone; nothing it could do is lost.

## For the ticket pass

- Where the card's still comes from: a step picture of the reel's run, or a frame of the video.
