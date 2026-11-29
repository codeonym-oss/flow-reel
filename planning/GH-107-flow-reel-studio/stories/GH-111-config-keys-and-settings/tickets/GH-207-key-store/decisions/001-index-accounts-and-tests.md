# 001: An index without values, accounts named after scope, a keychain per data folder

**Date:** 2026-11-29 (decided alone)

**Decision:**

- **`keys.json`** in the data folder lists each key's name, scope, workspace, server and store, never a value: the
  keychain can't be listed, and `key list` and the run (GH-208) need the server a key was saved with.
- **Keychain service** `flow-reel <data folder>`, **account** `global/<NAME>` or `<workspace id>/<NAME>`. Naming the
  service after the data folder keeps two data folders, such as the tests' temporary ones, from sharing keys.
- **On Linux only the Secret Service is a keychain:** the library would fall back to the kernel keyring, which forgets
  keys at a restart, so without a Secret Service a key goes in the file.
- **The file fallback** is `credentials.json`, an object from account to value, written at 600 (Windows: `icacls`
  removing inheritance and granting the person only). Reading it checks the same, and refuses with the fixing command.
- **A key's server** is the origin of a URL; a known provider's key name maps to its base URL's origin; another name
  needs `--server`.
- **Names** are capitals, digits and underscores, as environment variable names are, since GH-208 maps them from
  `apiKeyEnv`.
- **Tests** pass a keychain kept in memory, and one that throws for the fallback; the CLI test points D-Bus nowhere so
  Linux uses the file. Hidden input is raw-mode reading of the terminal, not tested beyond `--stdin`.
