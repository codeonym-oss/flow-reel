# Formulas and music

## Goal

A reel can state a formula the way a textbook prints it, and carry a quiet piece of music under its voice, with no
tool beside flow-reel.

## Design

- **A formula card:** `card.formula({ formula: "E = mc^2" })`, TeX drawn by KaTeX (already in the image through Mermaid),
  offline, in the card's theme, one line at a time when it has several. Checked where the script calls it.
- **Music under the voice:** `script({ music: "sounds/theme.mp3" })`, a file in the scripts folder, looped or cut to
  the reel's length, faded in and out, and lowered while a comment is spoken. `--no-sound` mutes it with the rest.

## Tickets, in order

1. A formula card.
2. Music under the voice.

## Not part of it

- Music from the network, or a library of tracks: the person brings the file (licences stay theirs).

Decided alone, under the epic's autonomy.
