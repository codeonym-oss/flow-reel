# 001: The Markdown's shape, and when it is written

**Date:** 2026-11-29 (decided alone, ticket pass)

**Question:** the Markdown's exact shape and paths; whether an export is remade when the reel changes.

**Decision:**

- `<script>.md` holds: a comment saying flow-reel wrote it from which script, a title (the script's name), a `<video>`
  of the reel with its VTT captions, a link to the video with its length (for renderers that drop `<video>`), and
  "What is said": each commented step's start and comment. Paths are relative to the file (`<script>.reel/...`).
  Comments are written as plain text: HTML and Markdown characters in them are escaped.
- **An export is written only when asked**, and writing it again replaces it. The Share tab says when it is older than
  the reel (by the files' times), so the person writes it again; flow-reel never remakes one on its own.
- The video and captions are downloaded through the reel's existing file route, named `<script>.<ext>`.
