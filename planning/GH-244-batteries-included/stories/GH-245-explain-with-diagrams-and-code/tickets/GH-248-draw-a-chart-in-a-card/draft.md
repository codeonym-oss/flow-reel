# Draw a chart in a card

## Problem

"Checkout got 40% faster" is said, never shown: a chart takes a spreadsheet and a screenshot.

## Fix

`card.chart` draws a bar, line or donut chart from its data, in the card's theme, and grows it:

```ts
await card.chart({ title: "Checkout time", kind: "bar", unit: "ms",
  labels: ["2.3", "2.4"], series: [{ name: "p95", values: [820, 490] }] });
```

Several series get the theme's colours and a legend; values are labelled.

## Out of scope

Data from files (CSV, JSON): a script reads them itself and passes the values.

## Done when

- A reel with a bar, a line and a donut chart shows them growing, then whole, labelled (e2e).
- Mismatched lengths, negative donut values, empty data and unknown kinds fail where the script calls the card (unit).
