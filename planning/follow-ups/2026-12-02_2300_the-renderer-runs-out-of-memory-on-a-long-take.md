---
status: done
from: agent
found-while: the "Every feature" docs (#316)
resolved-by: "#320"
---

# The renderer runs out of memory on a long recording cut into many pieces

**Seen:** composing a reel of the studio (a 2560×1440 recording, a few cards, then a long stretch of the app), the
render's ffmpeg was killed by the kernel for using too much memory. The reel was dropped from the docs.

**Where:** `src/composer/media/render.ts:102` and `:124`. Each insertion, stretch or skip adds another
`[0:v]trim=…` branch. Every branch reads the same `[0:v]` input, so ffmpeg queues decoded raw frames for the branches
that haven't reached their range yet. A long recording with many pieces holds many full-size raw frames at once.

**Why later:** it showed up while making the docs videos, not in any reel the tests make. The release didn't depend
on it.

**What fixing it would take:** a graph where no input feeds many trims at once. Either render each piece from its own
input with `-ss`/`-to` (one decoder per piece, frames never queue), or split the work into separate ffmpeg passes and
concatenate them. A test should compose a long recording with many pieces under a memory limit (`docker run --memory`).

## Done

One input per piece, seeked with `-ss`, each decoding on one thread. Measured in the composer image, 40 s at
1080p in 21 pieces: 4.4 GB at the peak before, 0.95 GB after, 0.79 GB for the same render uncut.
