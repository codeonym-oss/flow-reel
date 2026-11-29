# GH-226 implementation

## Read
- plugin/references/language.md, troubleshooting.md, plugin/skills/reel/SKILL.md, plugin/scripts/preflight.mjs;
  test/unit/plugin.test.ts and plugin-helpers.test.ts.

## Steps
1. language.md: `date`, "Asking a person", "Keeping things private", the real clock, `--unattended` → check: the
   plugin's typecheck and flags tests.
2. troubleshooting.md: the clock line → check: read.
3. The reel skill: the words, what to note while exploring, where to put them → check: the plugin tests.
4. preflight.mjs: a note for each interrupt without `autoResolve: true`, by line → check: a helpers test.

## Tests
- The language and the reel skill name `interrupt` and `redact`; preflight notes lines 1 and 3 of a script, and
  nothing for an interrupt that goes on by itself.

## Risks
- preflight reads the script's text, not its code: an `interrupt(` in a comment or string counts.

The plugin's release commit touches only `plugin/`; these tests and this folder land in a separate `test:` PR.
