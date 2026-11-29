# GH-225 implementation

## Read
- src/adapters/playwright/wrap.ts (typing, chained words), src/composer/phases/record.ts (replay, stageOf),
  src/composer/steps.ts (action), src/adapters/playwright/integration.ts (showing).

## Steps
1. `redact.ts`: options, marking, the document watch, `typedUnseen` → check: unit test of the options.
2. `locator.redact()` in the wrapper, typed in `index.ts` → check: typecheck.
3. Masks for redacted fields; the stage's `secret()` and the guard in typing → check: wrap unit tests.
4. The recording starts the script before the video; the timer's `ready` → check: e2e reel covers from frame one.
5. Failed runs' element names skip redacted ones.
6. Docs: overlays or scripts guide, CONTEXT.md.

## Tests
- Unit: redact options, the secret guard, masks.
- e2e: a page with a magenta box, one in a frame (blur) and one that appears later; no reel frame keeps magenta; text
  typed into a redacted field is in no file of the run or the reel.

## Risks
- `filter` makes a containing block: a fixed element inside a redacted one moves with it.
- A newly matching element can show for a frame (decision 001).
