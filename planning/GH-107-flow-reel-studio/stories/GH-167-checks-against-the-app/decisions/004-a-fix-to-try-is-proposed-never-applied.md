# 004: A fix to try is proposed, never applied

**Date:** 2026-11-28 (decided alone)

**Question:** how does flow-reel propose a fix for a step that failed in the app?

**Decision:** the host compares what the page showed (decision 003) with the script's last good run: the element now
where that run acted, of the same role, else the one whose name is nearest. It shows the script's line before and
after, "Copy the fix for your agent", "Open the script at that line", and "It's a bug in the app". flow-reel never
edits the script.

- **Why:** a script is written by a person or their agent; a wrong guess applied silently would make a reel that
  shows the wrong thing.
- **No fix:** with no last good run and no near name, the page says what was looked for and shows the picture.
