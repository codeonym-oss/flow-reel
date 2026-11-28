# Share as Markdown, captions and video

**Problem:** taking a reel to the docs or a pull request means finding its folder and writing the Markdown by hand.

**Change** (story decision 004): a reel's page gets a Share tab: the video (MP4) and captions (SRT, VTT) to download as
they are, "Copy the reel's folder", and Markdown for the docs, written beside the reel as `<script>.md` (the video
and the transcript, timed). `flow-reel export <script> --md` does the same. "Export" goes in `CONTEXT.md`.

**For the ticket pass:** the Markdown's exact shape and its paths (relative to the file); whether an export is
remade when the reel changes, or says it is older.

**Done when:** the Share tab downloads the MP4 and captions, writes `onboarding.md` beside `onboarding.reel/` with the
video and its transcript, and `flow-reel export onboarding --md` writes the same file.
