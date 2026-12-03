# Table cards

A table card shows rows one after another, numbers aligned, with the row that matters marked.

```{raw} html
<video controls preload="metadata" playsinline poster="../../../_static/demos/features/table-card.jpg" style="width:100%;border-radius:12px">
  <source src="https://cdn.codeonym.work/flow-reel/0/v0.8.0/table-card.mp4" type="video/mp4">
  <track kind="captions" src="../../../_static/demos/features/table-card.vtt" srclang="en" label="English">
</video>
```

:::{dropdown} The script of this video
```{literalinclude} ../../demos/features/table-card.reel.ts
:language: ts
```
:::

## Use it

```ts
await card.table({ title: "Plans", highlight: 2, columns: ["Plan", "Seats", "Price / month"], rows: [
  ["Free", 1, 0], ["Team", 10, 12], ["Business", 1000, 39.5],
] });
```

- The rows appear one after another from the end of the way in until 60% of the card's length, then the table holds.
- A column of numbers only aligns right, in the mono font, with thousands grouped (`1,000`). Write a number as text
  (`"1.0"`, `"$12"`) to show it as written.
- `highlight` marks one row in the accent: the plan to pick, the release that got faster.
- At most six columns and ten rows, sized to fit the card. Without a title, the table sits in the middle.

## Props

| Word | Props |
|---|---|
| `card.table({ … })` | `columns` (two to six), `rows` (up to ten, a cell for each column: text or a number), `highlight?` (a row's number, from 1), `reveal?: "rows"` (default) or `"none"`, `kicker?`, `title?` |

## See also

- [Cards](index.md): options every card takes.
- [Script API](../../reference/script-api.md#cards).
