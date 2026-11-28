# A reel: watch it, its script and its files

## Problem

The Reel screen replays a run's reel, but the script that makes it is on another screen.

## Change

- A reel's page at `/reels/<project>/<script>`, playing the reel in the project's output folder (decision 001): the
  player and the transcript, with Recompose.
- A Script tab: the source with the lines changed since the reel, Run, and Run again on save.
- A Files tab: every file with its size, to download; checked against the manifest (decision 003); copy the folder.
- The score folds under the player ("What happens when").
- The Scripts and Reel screens go; a script with no reel yet opens on its Script tab, and opening a script by its path
  moves to Reels (decision 002).

## Done when

- Every reel listed on Reels opens on its page and plays.
- A changed line shows on the Script tab; Run starts a run that appears in the top bar.
- The video downloads, and a tampered file shows as not matching its manifest.
