# Implementation: global and local configuration

**Read first:** `src/workspace/config.ts`, `src/host/new-run.ts`, `src/host/run-folder.ts`, `src/cli/command.ts`.

1. `src/workspace/global.ts`: `config.json` in the data folder, validated with the workspace's own checks; `layered`
   takes the nearest integration and the nearest voice entry whole. → check: `global-config.test.ts`.
2. `startCompose` resolves settings from `layered`; `createRun` takes limits phase by phase and `keepRuns` from the
   workspace, then the global file. → check: `run-folder.test.ts`.
3. `flow-reel config list|get|set|unset` with `--global`/`--local`; `list` names each value's level. → check: the CLI
   test in `global-config.test.ts`.
4. Docs: configuration ("The global configuration"), the CLI reference, CONTEXT.md. → check: `sphinx-build -W`.

**Risks:** none outside this ticket: no setting is read anywhere else.
