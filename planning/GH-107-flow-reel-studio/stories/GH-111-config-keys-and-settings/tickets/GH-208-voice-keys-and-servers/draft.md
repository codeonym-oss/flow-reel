# A voice names its key and scope, and a key goes only to its server

**Problem:** a voice reads `apiKeyEnv` from the environment, and a committed `baseUrl` could send a person's key to
any server.

**Change** (story decisions 004, 005): the voice entry's `key: { name, scope }`; the run's process reads the key from
the store and refuses an endpoint other than the key's server; `apiKeyEnv` and the environment's keys go. Docs, the
migration guide (0.7's `apiKeyEnv`, CI with `--stdin`).

**For the ticket pass:** what `init` does with a 0.7 `apiKeyEnv`; the checks before a run starts and on resume; the
messages.

**Done when:** two workspaces use two values of `OPENAI_API_KEY`, one global and one local, each reaching only its own
server; a cloned project pointing a global key elsewhere is refused; CI composes with a key saved from a secret.
