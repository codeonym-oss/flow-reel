# Diagram cards

A diagram card draws a Mermaid diagram in the card's theme, building it part by part.

```{raw} html
<video controls preload="metadata" playsinline poster="../../../_static/demos/features/diagram-card.jpg" style="width:100%;border-radius:12px">
  <source src="https://cdn.codeonym.work/flow-reel/0/v0.8.0/diagram-card.mp4" type="video/mp4">
  <track kind="captions" src="../../../_static/demos/features/diagram-card.vtt" srclang="en" label="English">
</video>
```

:::{dropdown} The script of this video
```{literalinclude} ../../demos/features/diagram-card.reel.ts
:language: ts
```
:::

## Use it

```ts
await card.diagram({ title: "How a view is saved", diagram: `flowchart LR
  UI[Views menu] --> API[/views API/] --> DB[(Postgres)]` });
await card.diagram({ file: "diagrams/checkout.mmd" });
```

- Any [Mermaid](https://mermaid.js.org/intro/) diagram: flowcharts, sequence, class, state and entity-relationship
  diagrams, timelines and the rest. It is drawn in the card's theme and fonts, and fills the card.
- It builds part by part in reading order (left to right in a wide diagram, top to bottom in a tall one), edges drawn
  as lines, from the end of the way in until 60% of the card's length; then it holds whole.
- A syntax error stops the compose where the script calls `card.diagram`, with Mermaid's message, which names the
  line.

## Props

| Word | Props |
|---|---|
| `card.diagram({ … })` | `diagram` (Mermaid) or `file` (a `.mmd` file in the scripts folder), `reveal?: "build"` (default) or `"none"`, `kicker?`, `title?` |

## See also

- [Cards](index.md): options every card takes.
- [Script API](../../reference/script-api.md#cards).
