# Quote cards

A quote card shows what someone said, with their name, role and picture.

```{raw} html
<video controls preload="metadata" playsinline poster="../../../_static/demos/features/quote-card.jpg" style="width:100%;border-radius:12px">
  <source src="https://cdn.codeonym.work/flow-reel/0/v0.8.0/quote-card.mp4" type="video/mp4">
  <track kind="captions" src="../../../_static/demos/features/quote-card.vtt" srclang="en" label="English">
</video>
```

:::{dropdown} The script of this video
```{literalinclude} ../../demos/features/quote-card.reel.ts
:language: ts
```
:::

## Use it

```ts
await card.quote({ quote: "Saved views cut our triage from ten minutes to one.", author: "Ada Byron",
  role: "Support lead, Orbit", image: "people/ada.png" });
```

## Props

| Word | Props |
|---|---|
| `card.quote({ … })` | `quote`, `author?`, `role?` (under the author), `image?` (the author's picture, shown round). The longer the quote, the smaller its words. |

## See also

- [Cards](index.md): options every card takes.
