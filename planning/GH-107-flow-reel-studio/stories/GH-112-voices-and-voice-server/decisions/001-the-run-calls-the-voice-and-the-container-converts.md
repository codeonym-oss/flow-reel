# 001: The run's process calls the voice; the composer container only converts what came back

**Date:** 2026-11-29 (decided alone)

**Question:** where does a voice's request leave from, now that the runner must hold no key and `localhost` endpoints
must work?

**Decision:** **the voice phase has two parts. The run's process, on the host, asks the voice for each comment that no
earlier clip covers and saves each answer as it came, with its format. Then the composer container, offline, turns the
answers into the clips the reel uses (24 kHz mono 16-bit WAV), measures them and writes `voice.json`, as today.** A
clip of the reel before is reused when its comment and voice settings match, whichever voice spoke it (GH-33 decision
002), so nothing is asked twice.

- **Why:** a key never enters a container, so a script never runs beside one; `localhost` is the person's computer, not
  the container's; ffmpeg stays in the image (it never runs on the host).
- **Resume:** a run stopped in the voice phase goes on from it. Answers already saved are kept, and only the missing
  ones are asked again.
- **Not chosen:** the container calling the voice through a proxy on the host (a second path for every request, and the
  key still in the request the container builds); converting on the host (ffmpeg on the host, or a decoder of our own
  for every format a server may send).
