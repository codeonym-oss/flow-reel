# Explain with diagrams, code and charts

## Goal

A reel can explain the ideas behind a feature, not only show the app: how a request flows, what the code looks like,
how a number changed. A script says it in one line, and it is drawn and animated in the brand's look.

## What it delivers

- `card.code`: highlighted code, from the script or a file, typed or revealed line by line, with lines picked out.
- `card.diagram`: a Mermaid diagram that builds itself, node by node and edge by edge.
- `card.chart`: a bar, line or donut chart that grows from its data.
- `card.terminal`: a terminal session typed out, command by command, with its output.
- The plugin teaches the new cards.

## Rules every ticket keeps

- They are built-in cards (decision 001): theme, transitions, `ms` and the comment's timing work as for every card.
- What a card draws with is bundled in the card runtime (epic decision 002) and served on the card origin. Nothing
  loads from the network.
- A card's animation builds over the first part of its time and then holds, whatever the card's length (decision 003).
- A card page that needs time to get ready says so with `window.flowReelReady` (decision 004).
- What can be checked where the script calls the card is checked there, naming the word (GH-76 decision 001).
- Each ticket updates CONTEXT.md, the docs and the public types. The plugin's own changes go in their own pull request.

## Tickets, in the order they ship

1. GH-246: Show code in a card (`card.code`), with the card runtime and the readiness hook.
2. GH-247: Draw a diagram in a card (`card.diagram`).
3. GH-248: Draw a chart in a card (`card.chart`).
4. GH-249: Play a terminal session in a card (`card.terminal`).
5. GH-250: The plugin teaches the code, diagram, chart and terminal cards.
