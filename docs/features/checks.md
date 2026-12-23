# Check against the app

A **check** replays a script's steps in the app, with no capture, no voice and no video, to see that they still work. Run it before a long compose, in CI, or every night from the studio.

```{raw} html
<video controls preload="metadata" playsinline poster="../../_static/demos/features/check.jpg" style="width:100%;border-radius:12px">
  <source src="https://cdn.codeonym.work/flow-reel/0/v0.8.0/check.mp4" type="video/mp4">
  <track kind="captions" src="../../_static/demos/features/check.vtt" srclang="en" label="English">
</video>
```

:::{dropdown} The script of this video
```{literalinclude} ../demos/features/check.reel.ts
:language: ts
```
:::

A **check** is a run with one phase: it replays the script's steps in the app, with no capture, no voice and no video,
to see that they still work. It takes about as long as the script itself, and publishes nothing.

```sh
npx flow-reel check reels/settings.reel.ts
```

A check that fails names the step whose target is gone, and keeps a picture of the page as it failed; the studio shows
it on the run's page, with what the step looked for and what was there instead. A recording that fails at a step keeps
one too. Watch, wait, cancel and the history work as for any run. A
check takes its turn like a recording, keeps its files for as many runs as `keepRuns` says, apart from the composes,
and is limited by `limits.record`.

## Scheduled checks

The studio can also check a workspace's reels on its own, while it runs: each night or each Monday, at the time you say,
one after the other. It is off until `checks` in `flow-reel.json` turns it on, because a check clicks and types in the
app for real: turn it on only for scripts whose app is safe to use every night, such as one on your computer. A reel
whose app doesn't answer is skipped, and Home says so with what the checks found. A time missed while the studio was
closed is not caught up: "Check all" on the Reels page does it.

```json
{
  // ...
  "checks": { "every": "night", "at": "02:00" }
}
```

## See also

- [Check reels in CI](../recipes/check-reels-in-ci.md).
- [Runs](runs.md): watch, wait, cancel and the history work for checks too.
