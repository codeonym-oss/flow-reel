# The plugin knows there is no default voice, and one composer image

**Problem:** from runtime 0.8 there is no default voice (GH-198), no `-cloud` tag, and the local voice is its own
image (GH-197). The plugin's preflight, skill and references said otherwise.

**Change:** preflight names `flow-reel:<version>` for every voice and `flow-reel-voice:<version>` for the local voice,
and notes a workspace without a voice; the skill asks the person which voice before composing.

**Done when:** the plugin's helper tests cover the three cases (cloud, local, none). Merged in #204.

Decided alone: the pull request also changes `test/unit/plugin-helpers.test.ts`, whose expectations change with
preflight's, so it isn't plugin-only; the runtime's next release is a feature release anyway.
