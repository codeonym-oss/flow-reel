# Completion, hovers and errors while writing a script

## Problem

Writing a script means knowing flow-reel's words, their props and Playwright's API by heart, or reading the docs
beside it. Mistakes show only when a run fails.

## Fix

The editor gets a TypeScript language service in a web worker (story decision 003), with flow-reel's public types and
Playwright's: completion with each word's docs, hovers, and errors underlined as the person types (a wrong card prop,
a misspelt sound, a missing await on a card).

## Out of scope

Types of the person's own modules beyond the script file; formatting; refactors.

## Done when

- Typing `card.` offers every card word with its docs, and a wrong prop is underlined with TypeScript's message
  (browser check).
- The worker loads only from the studio's own files (browser check with the network off).
