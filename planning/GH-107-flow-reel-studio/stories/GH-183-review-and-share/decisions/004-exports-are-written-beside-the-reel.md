# 004: Exports are written beside the reel, never inside it

**Date:** 2026-11-29 (decided alone)

**Question:** where do the other formats go, and what makes them?

**Decision:** **an export is a file made from a reel, written in the output folder beside it as
`<script>.<format>`:** `.md` for the docs (the video and the transcript), `.gif` for a pull request. The reel's own
files (the MP4, the captions as SRT and VTT) are downloaded as they are. The manifest never lists an export, and
`verify` never reads one. Markdown is written by flow-reel itself; a GIF needs ffmpeg, so it is made in the composer
image like every other media step, and takes its turn at heavy work. `flow-reel export <script> --md|--gif` makes
them from the terminal.

- **Why:** a reel stays exactly what its manifest says; ffmpeg runs only in the composer image.
- **Not chosen:** a GIF in every reel: minutes of work and megabytes nobody asked for.
