# Music under the voice

## Problem

Feature videos usually carry quiet music. A reel has none, and adding it means editing the video in another tool.

## Fix

`script({ music: "sounds/theme.mp3" })` (or `{ file, volume? }`): a file in the scripts folder, mixed under the reel,
looped or cut to its length, faded in over 1 s and out over 2 s, and lowered while a comment is spoken. `--no-sound`
mutes it. The manifest records the file's hash, so a changed track is a changed reel.

## Done when

- The mix plan (loop, cut, fades, ducking) is checked (unit).
- A reel with music has it in its audio (e2e).
- Docs: the sounds guide.
