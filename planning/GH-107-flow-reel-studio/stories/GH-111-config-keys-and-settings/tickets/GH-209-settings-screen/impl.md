# Implementation: the studio's Settings screen

**Read first:** `src/cli/config.ts`, `src/cli/key.ts`, `src/host/keys.ts`, `src/studio/server.ts`, `src/studio/api.ts`,
`web/src/app.tsx`.

1. Move `config`'s logic to `src/workspace/configure.ts` (`configRows`, `getConfig`, `changeConfig`) and
   `knownServer` to `src/host/keys.ts`. → check: `global-config.test.ts`, `keys.test.ts`.
2. `src/studio/settings.ts` and its routes: settings, change, save and remove a key, try the voice. → check:
   `studio-settings.test.ts`.
3. `web/src/settings.tsx`, the screen in the shell. → check: typecheck, and by hand in a browser.
4. Docs: the CLI reference's studio section. → check: `sphinx-build -W`.
