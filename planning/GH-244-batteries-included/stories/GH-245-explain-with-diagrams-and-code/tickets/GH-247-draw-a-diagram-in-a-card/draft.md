# Draw a diagram in a card

## Problem

Explaining how parts of a system talk takes a diagram, drawn in another tool and pasted as a still image.

## Fix

`card.diagram` draws a Mermaid diagram (story decision 002) in the card's theme and builds it, part by part and edge
by edge, in reading order along the diagram (decision 001):

```ts
await card.diagram({ title: "How a view is saved", diagram: `flowchart LR
  UI[Views menu] --> API[/views/] --> DB[(Postgres)]` });
await card.diagram({ file: "diagrams/checkout.mmd" });
```

## Out of scope

Picking out parts of a diagram step by step with several comments.

## Done when

- A reel with a flowchart and a sequence diagram shows them building and then whole, in a dark and a light theme (e2e).
- A diagram with a syntax error fails the render with Mermaid's message and line; a missing file or an empty source
  fails where the script calls it (e2e, unit).
