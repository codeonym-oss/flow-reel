# Edit a script in the studio

## Problem

The studio shows a script but can't change it: to fix a comment or a wait, a person leaves for their editor, then
comes back to run it again.

## Fix

The Script tab becomes an editor (CodeMirror): the script highlighted as TypeScript, the lines changed since the reel
marked as today, Save and Ctrl+S, and an unsaved mark. Run on save runs after a save made here as after one made
elsewhere.

- A save sends the text and the hash of the text it started from; the server writes it only when the file still has
  that hash, else refuses with "changed since you opened it", and the editor offers to load the new text
  (story decision 002).
- The write is atomic (a temporary file, then a rename), in the script's own path only.

## Out of scope

Completion and errors (next ticket); new scripts; editing files other than the script.

## Done when

- A change saved in the studio is in the file, and a run started after it uses it (unit and browser check).
- A save after the file changed on disk is refused, and the file keeps the other change (unit).
