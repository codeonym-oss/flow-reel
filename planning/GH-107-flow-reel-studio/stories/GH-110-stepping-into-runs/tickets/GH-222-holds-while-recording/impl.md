# GH-222 implementation

## Read first
- `src/composer/phases/record.ts`, `check.ts`, `src/composer/steps.ts` (`start`), `src/container/main.ts`,
  `protocol.ts`, `src/host/container.ts` (`runContainer`), `src/host/driver.ts`, `src/composer/timeline.ts`,
  `src/composer/schema/cues.ts`, `src/composer/phases/plan.ts`.

## Steps
1. `stepTimer` takes `gate(index)`, awaited as a step starts, before it settles. → check: unit test, a gate runs before
   each step and its wait doesn't count in the step.
2. `src/composer/holds.ts`: the container's holds (input lines in, `before(step)` out). → check: unit tests.
3. Protocol: `ContainerInput` adds `hold | step | release`; `ContainerMessage` adds `gate`. `main.ts` reads them for
   record and check.
4. Record in parts: a clock across parts; each part its marker; the join by stream copy; `capture.gaps`. Check waits.
   → check: e2e.
5. Cue sheet: optional `gaps`; `planTimeline` drops them as cut spans with no card. → check: unit test of the plan.
6. Host: `PhaseHooks.steer` and `gate`; the driver sends hold/step/release to the container and records `held` at a
   step gate; the phase's limit pauses while held; a stopped held run ends its phase. → check: driver unit tests.
7. Docs: runs guide (holds while recording), CONTEXT.md if needed.

## Tests
- Unit: step timer gate, holds, plan gaps, driver step gates.
- e2e: one script composed held three times while recording and never held: same steps, no marker colour in the
  video, durations within a few frames.

## Risks
- The concat demuxer needs parts encoded alike: the same ffmpeg command records each.
- A hold inside a stretch can't happen: a stretch opens no step.
