# GH-224 implementation

## Steps
1. `src/composer/interrupt.ts`: `interruptSettings(message, options)` validates (decision 002). → check: unit test.
2. Script API: `ScriptContext.interrupt`, types with overloads; Playwright adapter passes `until` as a visibility
   check. Stage gains `interrupt`.
3. Record/check: stop the capture, report `{type:"interrupt", …}`, wait for `answer` on the input or `until`
   (report `resolved`), resume. Unattended: pass or fail at once.
4. Run engine: `held` takes `interrupt`, `until` optional; `stepped-in` moves `until`. Control v2 `answer` with a
   value; listen lets anyone answer while nobody controls, and makes a tab using the screen the controller.
5. Driver: `gates.interrupted/resolved`, `answer(value)`, countdown with `autoResolve`, stepping in stops it.
6. Studio: the held bar shows the message, Continue or the field; WS `answer`; Home lists it with the message;
   `watch` prints it.
7. CLI `--unattended`. Docs: script API, runs guide, CONTEXT.md.

## Tests
- Unit: settings, machine, driver (answer, timeout with and without autoResolve, until, stepping in), holds ask.
- e2e: an interrupt with a text input answered over the control line, the value used by the script; one with `until`;
  `--unattended` passes an autoResolve one and fails another.
