# Code cards

A code card shows code from a file or the script, highlighted in the brand's colours, then picks out the lines that matter.

```{raw} html
<video controls preload="metadata" playsinline poster="../../../_static/demos/features/code-card.jpg" style="width:100%;border-radius:12px">
  <source src="https://cdn.codeonym.work/flow-reel/0/v0.8.0/code-card.mp4" type="video/mp4">
  <track kind="captions" src="../../../_static/demos/features/code-card.vtt" srclang="en" label="English">
</video>
```

:::{dropdown} The script of this video
```{literalinclude} ../../demos/features/code-card.reel.ts
:language: ts
```
:::

## Use it

```ts
await card.code({ file: "snippets/save-view.ts", lines: "12-24", highlight: "16-18", title: "Saving a view" });
await card.code({ code: "npm install flow-reel", language: "shell", reveal: "type" });
```

- The code is highlighted in the theme's colours, keywords in its accent. It shrinks to fit its window; at most 40
  lines are shown.
- It builds from the end of the way in until 60% of the card's length, then the `highlight`ed lines are picked out and
  the others dim. Give the card a comment, or `ms`, long enough to read it.
- A part of a file keeps the file's line numbers, and loses its common indent.
- `language` takes [Shiki's names](https://shiki.style/languages) and aliases; `text` shows it plain.

## Props

| Word | Props |
|---|---|
| `card.code({ … })` | `code` or `file` (in the scripts folder), `lines?` (one range of the file, such as `"10-30"`), `language?` (from the file's ending by default), `label?`, `highlight?` (`"4-6,9"`, a number or a list), `reveal?: "lines"` (default), `"type"` or `"none"`, `kicker?`, `title?` |

## See also

- [Cards](index.md): options every card takes.
- [Script API](../../reference/script-api.md#cards).
