# Export a reel's chapters

## Problem

A reel shared on a video site needs its chapters as timestamps (`0:00 Intro`) in its description. The reel knows its
chapter cards, but only at the time they were recorded, not where they start in the video, and nothing exports them.

## Fix

- The reel's transcript records where each card starts in the video: `cards: [{ card, title?, startMs }]`.
- A `chapters` export beside the Markdown one, written as `<script>.chapters.txt` next to the reel: one line per
  chapter card, `m:ss Title`, starting at `0:00` (the intro's title, else "Intro"), as video sites read them. A reel
  with no chapter card offers none.

## Done when

- A reel's transcript holds its cards at their place in the video, through speed-ups and skips (unit, e2e).
- The chapters file matches the reel's chapter cards; the Share tab offers it (unit and browser check).
