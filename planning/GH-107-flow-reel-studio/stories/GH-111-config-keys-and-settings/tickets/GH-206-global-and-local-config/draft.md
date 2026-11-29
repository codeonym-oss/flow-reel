# Global and local configuration, and the config commands

**Problem:** every workspace repeats its voice and brand; nothing sets a default for all of them.

**Change** (story decisions 001, 002): `config.json` in the data folder holds global settings; `resolveSettings` takes
flag, then local, then global, then default, with a voice entry whole. `flow-reel config get|set|unset|list` with
`--global`/`--local`; `list` names each value's level.

**For the ticket pass:** the key syntax of `config set` (dotted paths such as `voice.adapter`, values as JSON or text);
which fields the global file accepts; how `--save-config` relates to `config set --local`.

**Done when:** a global voice composes in a workspace without one, a local one overrides it, and `config list` says
which applies.
