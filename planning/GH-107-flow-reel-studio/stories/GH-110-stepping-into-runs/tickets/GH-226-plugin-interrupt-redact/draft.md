# The plugin teaches `interrupt` and `redact`

**Problem:** agents writing scripts don't know a script can ask a person or hide data.

**Change:** the plugin's language reference and the reel skill explain `interrupt` (when a person must act: logins
with codes, payments) and `redact`; its preflight says a script with a required interrupt can't run unattended.

Its references also stop saying the page's clock is fixed (`language.md`, `troubleshooting.md`): #220 made it real time.

**Done when:** the plugin's tests name both words, and its release commit touches only `plugin/`.
