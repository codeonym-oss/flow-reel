# A studio that writes scripts

## Goal

A person can write and change a script in the studio, with the help an editor gives (completion, the docs of each
word, errors as they type), start a new one there, and take its chapters out of a reel for a video site.

## What it delivers

- An editor on a reel's Script tab: the script highlighted, saved with Ctrl+S or Save, Run on save as today.
- Completion, hovers and errors while writing, from flow-reel's and Playwright's types: every word, card, sound and
  option is offered with its docs.
- A new script from the studio: a name and a URL make a starter script in the scripts folder, opened in the editor.
- A chapters export: the reel's chapter cards as the timestamps video sites read, beside the Markdown export.

## Rules every ticket keeps

- The studio writes a script only when the person saves what they typed (decision 001). flow-reel still never
  changes a script on its own: a fix to try stays proposed (GH-167 decision 004).
- A save never overwrites a change made elsewhere: when the file changed on disk since it was opened, the save is
  refused and the editor says so (decision 002).
- The editor's help runs in the browser, from what the package ships; nothing loads from the network (decision 003).
- Each ticket updates the docs and CONTEXT.md, with unit tests for the server and browser checks for the screens.

## Tickets, in the order they ship

1. GH-258: Edit a script in the studio.
2. GH-259: Completion, hovers and errors while writing a script.
3. GH-260: Start a new script from the studio.
4. GH-261: Export a reel's chapters.
