# 001: A note keeps the step it was written at; only the studio writes notes

**Date:** 2026-11-29 (decided alone, ticket pass)

**Question:** story decision 002 finds a note's step from its version's transcript when it is shown. What when that
version's files are cleaned? And how are two writes kept apart?

**Decision:**

- **The note keeps its step's number and comment, read from its version's transcript when it is written.** A
  version's files go with `keepRuns`; the note must still say where it was. This replaces "never stored" in story
  decision 002; the rest of it stands.
- A note is written on the version in the output folder (the one the Notes tab plays). A reel with no version on this
  computer (composed elsewhere) takes notes too, with no version.
- **Only the studio writes notes**, one write at a time in its one process: read, change, write the file durably.
  `flow-reel notes` only reads them.
- The request names each note's time, step and comment, and the version it was written on when that isn't the newest.
  No script line: a step's line isn't kept by a done compose.
- Home doesn't count open notes yet: a later change if wanted.
