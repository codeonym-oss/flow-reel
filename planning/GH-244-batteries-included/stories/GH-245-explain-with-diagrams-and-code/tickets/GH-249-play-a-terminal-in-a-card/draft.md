# Play a terminal session in a card

## Problem

Developer tools are used from a terminal, and a reel of a web app can't show the command that set it up.

## Fix

`card.terminal` plays a terminal session: each command is typed after the prompt, then its output appears.

```ts
await card.terminal({ title: "Install", lines: [
  { command: "npm install flow-reel" }, { output: "added 12 packages in 2s" },
  { command: "npx flow-reel init" }, { output: "Orbit (orbit) is a workspace now" },
] });
```

## Out of scope

Running real commands: the session is what the script writes.

## Done when

- A reel with a terminal card shows commands typed and outputs appearing in order, then the whole session (e2e).
- Empty sessions and lines that are neither a command nor an output fail where the script calls it (unit).
