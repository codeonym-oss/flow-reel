---
status: done
from: person
found-while: GH-110
resolved-by: fix/226-preflight-reads-code and test/226-preflight-reads-code
---

# preflight counts an `interrupt(` in a comment or a string as an interrupt that needs a person

`askedInterrupts` in plugin/scripts/preflight.mjs finds a script's interrupts by searching its text for
`interrupt(` and reading up to the matching parenthesis. An `interrupt(` in a comment, a string or a template, and a
parenthesis inside a string in the call, are read as code: the note can name a line that asks nobody, or miss
`autoResolve: true` after a string holding `)`.

Left for later because the note is advice, not a failure, and real scripts rarely say `interrupt(` outside a call.

A fix: strip comments and string contents before searching (a small tokenizer), or parse the script with
TypeScript's scanner if the plugin can depend on it. Tests go in test/unit/plugin-helpers.test.ts (a `test:` PR); the
script's change is plugin-only (a `fix:` PR touching only `plugin/`).
