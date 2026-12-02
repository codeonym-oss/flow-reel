# 003: Notes go to the agent as a request; flow-reel never applies them

**Date:** 2026-11-29 (decided alone)

**Question:** how do notes become a new version?

**Decision:** **"Hand the notes to your agent" copies a request naming the script and, for each open note, its time,
step, line and comment, and the note's text.** `flow-reel notes <script>` prints the same, for an agent that works in
the terminal (`--json` for the open notes as data). The agent edits the script and composes; the new version is
compared with the one before (001).

- **Why:** the same path as a fix to try (GH-167 decision 004), and the CLI stays a way in (epic decision 027).
