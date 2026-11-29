# Show code in a card

## Problem

A reel can't show code: a person who wants to explain the change behind a feature takes a screenshot of their editor,
which is blurry, unthemed and still.

## Fix

`card.code` draws code highlighted as in an editor, in the card's theme, in a window with its file name:

```ts
await card.code({ file: "snippets/save-view.ts", highlight: "4-6", title: "Saving a view" });
await card.code({ code: "npm install flow-reel", language: "shell", reveal: "type" });
```

- The code comes from the script (`code`) or a file in the scripts folder (`file`); its language from `language` or
  the file's ending.
- `reveal`: `lines` (the default) shows it line by line, `type` types it, `none` shows it whole (story decision 003).
- `highlight` picks out lines; the others dim.
- The card runtime (epic decision 002) and `window.flowReelReady` (story decision 004) arrive with it.

## Out of scope

Diagrams, charts, terminals (their own tickets); editing code between two versions in one card.

## Done when

- A reel with code cards shows them highlighted, revealed and picked out, in every theme (e2e, frames checked).
- Unknown languages, missing files, both or neither of `code` and `file` and bad `highlight` fail where the script
  calls the card, naming the word (unit).
- A custom card that sets `window.flowReelReady` is painted after it settles; a rejection or a page that never gets
  ready fails the render with a message (e2e).
