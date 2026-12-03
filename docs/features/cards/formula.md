# Formula cards

A formula card draws TeX with KaTeX, one formula after another.

```{raw} html
<video controls preload="metadata" playsinline poster="../../../_static/demos/features/formula-card.jpg" style="width:100%;border-radius:12px">
  <source src="https://cdn.codeonym.work/flow-reel/0/v0.8.0/formula-card.mp4" type="video/mp4">
  <track kind="captions" src="../../../_static/demos/features/formula-card.vtt" srclang="en" label="English">
</video>
```

:::{dropdown} The script of this video
```{literalinclude} ../../demos/features/formula-card.reel.ts
:language: ts
```
:::

## Use it

```ts
await card.formula({ title: "Why it adds up", formula: String.raw`\sum_{i=1}^{n} i = \frac{n(n+1)}{2}

E = mc^2` });
await card.formula({ file: "formulas/cost.tex", reveal: "none" });
```

- TeX as [KaTeX](https://katex.org/docs/supported) draws it: fractions, sums, integrals, matrices, `aligned` and the
  rest. `String.raw` keeps the backslashes as typed. It is drawn in the card's text colour with KaTeX's own fonts,
  centred, and shrunk until the widest formula fits.
- A blank line starts the next formula, up to six. They appear one after another, from the end of the way in until
  60% of the card's length; `reveal: "none"` shows them all at once.
- TeX KaTeX can't read stops the compose where the script calls `card.formula`, with KaTeX's message.

## Props

| Word | Props |
|---|---|
| `card.formula({ … })` | `formula` (TeX; a blank line starts the next, up to six) or `file` (a `.tex` file in the scripts folder), `reveal?: "build"` (default) or `"none"`, `kicker?`, `title?` |

## See also

- [Cards](index.md): options every card takes.
- [Script API](../../reference/script-api.md#cards).
