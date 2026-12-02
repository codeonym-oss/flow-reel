# Review and share

## Goal

A reel is made to be watched by someone else: a reviewer who wants a moment changed, a pull request, the docs. Today
the studio plays a reel and lists its files, and that's all. This story lets a person leave notes at moments of a reel
and hand them to their agent, see what changed from one version to the next, and take the reel away in the format the
place needs: a video, captions, Markdown for the docs, a GIF for a pull request.

## What it delivers

- **Versions** (decision 001): a reel's page lists its versions, the composes that made it, and compares one with
  another: steps added, removed and reworded, the length, the voice, both reels side by side.
- **Notes** (002, 003): a note at a moment of the reel, shown on its timeline, resolved when done, handed to the agent
  as one request; `flow-reel notes <script>` for an agent in the terminal.
- **Share** (004): the reel's video and captions as they are, Markdown for the docs and a GIF, written beside the
  reel; `flow-reel export`.

## Rules every ticket keeps

- Every epic rule: one engine, scripts only in containers, no account, offline.
- **flow-reel never edits a script** (003): notes reach it through the agent.
- **A reel is what its manifest says** (004): exports sit beside it.
- **ffmpeg runs only in the composer image** (004).
- **Words before code:** "version", "note" and "export" go in `CONTEXT.md` with the ticket that first uses them.
- The page follows the approved mockup (v16): Notes, Script, Share and Versions on a reel's page.

## Tickets, in the order they ship

1. #184 A reel's versions, and what changed between two.
2. #185 Notes on a reel, handed to the agent.
3. #186 Share as Markdown, captions and video.
4. #187 Share as a GIF.

Decisions 001 to 005.
