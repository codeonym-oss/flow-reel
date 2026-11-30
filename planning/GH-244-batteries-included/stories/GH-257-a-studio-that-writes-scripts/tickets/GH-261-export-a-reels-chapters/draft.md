# Copy a reel's chapters

## Problem

A reel shared on a video site needs its chapters as timestamps (`0:00 Intro`) in its description. The reel knows its
chapter cards, on the video's clock (`events.json`), but nothing shows them that way.

## Fix

The Share tab shows the reel's chapters as video sites read them, one line per chapter card, `m:ss Title`, starting at
`0:00` (the intro's title, else "Intro"), with **Copy**. A reel with no chapter card shows none. Nothing is written
beside the reel: the text is the export.

## Done when

- The chapters match the reel's chapter cards and their times, in the formats video sites read (unit).
- The Share tab shows and copies them (browser check).
