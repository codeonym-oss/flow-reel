# 001: The studio writes a script only when the person saves it

**Date:** 2026-11-30 (decided alone, from the person's request: "add script editor with intellisence")

**Decision:** the studio edits scripts: the Script tab is an editor, and a save writes what the person typed to the
script's file. flow-reel still never changes a script on its own: a fix to try stays proposed (GH-167 decision 004),
and notes reach the script through the person or their agent.

- **Why:** the person asked for an editor in the studio. The rule it narrows was about guesses applied silently;
  a save is the person's own act.
- **Takes over:** GH-107 decision 001's "editing stays in the person's editor" (that decision was withdrawn).
