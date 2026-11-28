# 005: Four tickets, versions first

**Date:** 2026-11-29 (decided alone)

**Decision:** in this order, each shipping alone:

1. **A reel's versions, and what changed between two** (001): reads only what the runs already keep.
2. **Notes on a reel** (002, 003): written at a moment of the reel, resolved, handed to the agent; `flow-reel notes`.
3. **Share as Markdown, captions and video** (004): the Share tab, and `flow-reel export --md`.
4. **Share as a GIF** (004): made in the composer image; `flow-reel export --gif`.

- **Why:** versions are needed to read what notes asked for; the GIF is the only one that touches the image.
- "note", "version" and "export" are words of `CONTEXT.md` before any code says them (ticket 1 adds "version").
