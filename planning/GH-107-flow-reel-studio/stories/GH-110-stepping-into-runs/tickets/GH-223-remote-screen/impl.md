# GH-223 implementation

## Steps
1. `src/run/control.ts`: `input` with an `event` (validated shape). `listen`: only the controller; `Commands.input`.
   → check: unit test, another connection's input is refused.
2. Driver: `input(event)` passes `input <json>` to the container while held before a step; refuses otherwise.
3. Container: `src/composer/media/remote.ts` plays an event with xdotool / xclip; `main.ts` reads `input` lines.
   Image: `xdotool xclip`. → check: e2e.
4. Studio: WS `input` message → the tab's control connection. Run page: the live picture takes pointer, wheel, keys
   and paste while this tab holds the run before a step; a line says so.
5. Docs: runs guide (use the app while held), keys the browser keeps.

## Tests
- Unit: control refuses input from others and while not held; event validation.
- e2e: held before step 2, a click on the field, keys and a paste reach the app (the app posts the field's value to
  the test server); the run's folder, its log and the reel don't hold the typed text.
