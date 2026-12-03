# Chart cards

A chart card draws a bar, line or donut chart from the script's data, growing as it comes in.

```{raw} html
<video controls preload="metadata" playsinline poster="../../../_static/demos/features/chart-card.jpg" style="width:100%;border-radius:12px">
  <source src="https://cdn.codeonym.work/flow-reel/0/v0.8.0/chart-card.mp4" type="video/mp4">
  <track kind="captions" src="../../../_static/demos/features/chart-card.vtt" srclang="en" label="English">
</video>
```

:::{dropdown} The script of this video
```{literalinclude} ../../demos/features/chart-card.reel.ts
:language: ts
```
:::

## Use it

```ts
await card.chart({ kind: "bar", title: "Checkout time", unit: "ms", labels: ["2.3", "2.4"],
  series: [{ name: "p50", values: [380, 210] }, { name: "p95", values: [820, 490] }] });
await card.chart({ kind: "donut", title: "Where views are saved", labels: ["Sidebar", "Toolbar"], series: [{ values: [620, 290] }] });
```

- Bars grow, lines draw, a donut fills slice by slice, from the end of the way in until 60% of the card's length.
  Values are labelled with their `unit`: `"ms"` writes "490 ms", `"%"` writes "40%".
- The first series is in the theme's accent; the others in colours that stay apart from it. With several series, each
  needs a `name`, for the legend.
- A donut takes one series, its values 0 or more, and shows each label's share and the total.
- Data from a file: read it in the script and pass the values.

## Props

| Word | Props |
|---|---|
| `card.chart({ … })` | `kind: "bar"`, `"line"` or `"donut"`, `labels` (up to 24), `series` (up to six `{ name?, values }`, one for a donut), `unit?`, `reveal?: "grow"` (default) or `"none"`, `kicker?`, `title?` |

## See also

- [Cards](index.md): options every card takes.
- [Script API](../../reference/script-api.md#cards).
