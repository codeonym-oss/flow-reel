# Implementation: the plugin knows keys and scopes

**Read first:** `plugin/scripts/preflight.mjs` (`checkVoice`), `plugin/references/language.md` ("The voice"),
`plugin/references/comments.md`, `plugin/skills/reel/SKILL.md`, `test/unit/plugin-helpers.test.ts`.

1. `checkVoice` takes the saved keys from `flow-reel key list --json`, lazily, only for a cloud voice with a key.
   → check: the preflight test: missing, saved, another server, a local key of another workspace, no key.
2. The references and the reel skill say `flow-reel key set`, in the person's terminal, and that the agent never
   asks for, types or prints a key. → check: `grep -rn apiKeyEnv plugin` finds only the changelog.

**Risks:** none beyond the runtime's `key list --json` shape, which `keys.test.ts` pins.
