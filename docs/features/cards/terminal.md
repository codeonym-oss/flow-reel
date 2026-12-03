# Terminal cards

A terminal card types commands after a prompt and shows their output, for an install or a CLI.

```{raw} html
<video controls preload="metadata" playsinline poster="../../../_static/demos/features/terminal-card.jpg" style="width:100%;border-radius:12px">
  <source src="https://cdn.codeonym.work/flow-reel/0/v0.8.0/terminal-card.mp4" type="video/mp4">
  <track kind="captions" src="../../../_static/demos/features/terminal-card.vtt" srclang="en" label="English">
</video>
```

:::{dropdown} The script of this video
```{literalinclude} ../../demos/features/terminal-card.reel.ts
:language: ts
```
:::

## Use it

```ts
await card.terminal({ title: "Install", label: "zsh", lines: [
  { command: "npm install flow-reel" }, { output: "added 12 packages in 2s" },
  { command: "npx flow-reel init" }, { output: "Orbit (orbit) is a workspace now" },
] });
```

- Each command is typed after the prompt, behind a caret, then its output appears; the session plays from the end of
  the way in until 60% of the card's length, then holds with the caret blinking.
- Nothing runs: the session is what the script writes. An output may hold several lines; at most 24 rows are shown,
  sized to fit the window.

## Props

| Word | Props |
|---|---|
| `card.terminal({ … })` | `lines` (`{ command }` typed, `{ output }` shown), `prompt?` (`"$"` by default), `label?` (the window's tab), `reveal?: "type"` (default) or `"none"`, `kicker?`, `title?` |

## See also

- [Cards](index.md): options every card takes.
- [Script API](../../reference/script-api.md#cards).
