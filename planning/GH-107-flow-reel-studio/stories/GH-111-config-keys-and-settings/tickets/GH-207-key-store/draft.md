# Keys in the system keychain, or a protected file

**Problem:** keys come only from environment variables, so two projects can't hold two values of one name, and every
shell that composes needs them exported.

**Change** (story decision 003): `src/host/keys.ts` saves, reads, removes and lists keys in the keychain through
`@napi-rs/keyring`, or in a protected `credentials.json`; `flow-reel key set|remove|list`, hidden input or `--stdin`.

**For the ticket pass:** the service and account names in the keychain; how `key list` finds keychain entries (the
library can't list, so an index of names without values is kept); the Windows ACL check; how the tests run without a
keychain.

**Done when:** a key saved hidden or from standard input is read back; the file is used and announced without a
keychain; a readable file is refused; nothing prints a value.
