# GH-249 implementation

1. `src/composer/cards/terminal.ts`: `checkTerminal` (lines of `{ command }` or `{ output }`, prompt, label, reveal,
   kicker, title, at most 24 rows) and `terminalBody` (decision 001). → check: `test/unit/terminal-card.test.ts`.
2. Wiring: `terminal` in `CARD_WORDS`, `KINDS`, `card.terminal`, `TerminalCard` in `src/index.ts`. → check: typecheck.
3. Docs: the cards guide, CONTEXT.md. → check: e2e frames, the session growing in order, then whole.
