# The plugin teaches the code, diagram, chart and terminal cards

## Problem

An agent writing a script with the flow-reel plugin doesn't know the new cards, so it never uses them.

## Fix

The plugin's language reference and its reel skill say when to explain with a card instead of the app, and show each
of `card.code`, `card.diagram`, `card.chart` and `card.terminal` in a snippet that type-checks.

## Done when

- The plugin's snippets type-check against the package's types (the plugin test).
- The plugin change is its own pull request, touching only `plugin/`.
