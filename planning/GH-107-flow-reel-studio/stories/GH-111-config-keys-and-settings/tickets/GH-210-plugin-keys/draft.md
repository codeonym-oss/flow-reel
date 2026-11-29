# The plugin knows keys and scopes

**Problem:** the plugin's preflight checks `apiKeyEnv` in the environment, and its references tell people to export keys.

**Change:** preflight reads the voice's `key` and asks `flow-reel key list --json` whether it is saved; the references
say to run `flow-reel key set`, and that the agent never asks for or handles a key. Plugin-only.

**Done when:** preflight reports a missing or saved key by name and scope, never a value.
