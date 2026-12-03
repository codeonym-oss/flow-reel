# Long waits

A wait shows in real time unless the script shortens it. Wrap the wait, and only the wait, in one of two words.
**Pick by what the viewer should see:** `speedUp` when the progress means something (an answer streaming in, a list
filling up), `skip` when only the result matters (a build, an upload, a long job).

```{raw} html
<video controls preload="metadata" playsinline poster="../../_static/demos/features/long-waits.jpg" style="width:100%;border-radius:12px">
  <source src="https://cdn.codeonym.work/flow-reel/0/v0.8.0/long-waits.mp4" type="video/mp4">
  <track kind="captions" src="../../_static/demos/features/long-waits.vtt" srclang="en" label="English">
</video>
```

:::{dropdown} The script of this video
```{literalinclude} ../demos/features/long-waits.reel.ts
:language: ts
```
:::

## Speed up a wait

```ts
comment("Ask the agent, and watch it work through the answer.");
await page.getByRole("button", { name: "Send" }).click();
await speedUp(4, () => page.getByText("Done").waitFor({ timeout: 120_000 }));
```

`await speedUp(factor, fn)` runs `fn` as one action of its step and plays that stretch `factor` times faster, with a
"▶▶ ×4" badge in the top-right corner that fades in and out.

- **The factor** is above 1 and at most 16, fractions included (`1.5`). Frames are dropped, not blended, so it reads
  as fast-forward.
- **Inside `fn`:** actions, sounds, `flash` and zoom, at the faster pace. `comment`, a card, an overlay, and another
  `speedUp` or `skip` throw there, since they would add time. Put them before or after.
- **A comment** spoken over the stretch keeps its normal speed. If it outlasts the shortened stretch, the last frame
  holds until it ends.

## Skip a wait

```ts
comment("The build takes a while; here is the result.");
await page.getByRole("button", { name: "Build" }).click();
await skip(() => page.getByText("Build passed").waitFor({ timeout: 300_000 }), { style: "bar" });
```

`await skip(fn, options?)` runs `fn` as one action of its step and cuts that stretch from the video. In its place, a
card over the blurred frame from before the wait says how long was cut.

| Option | Values | Default |
|---|---|---|
| `label` | the card's words. `{duration}` shows the length cut ("38 s", "1 min 52 s"). A label without it shows as written. | `"{duration} skipped"` |
| `style` | `"clock"`: a panel in the middle with a clock ring. `"bar"`: a bar along the bottom. | `"clock"` |

- **It lasts** 1.5 s, or longer while a comment spoken over it hasn't finished. The comment is never cut. It
  follows the [brand](brand.md), and no cursor or zoom is drawn over it.
- **Inside `fn`:** actions and sounds only, and nothing of them is seen or heard. `comment`, a card, an overlay,
  `flash`, zoom, `speedUp` and another `skip` throw there.

## Rules for both

- Pass a function (`() => …`), not a promise.
- **Give the wait a `timeout`** that covers the real wait, since Playwright's default is 30 s.
- The event log records each as a `speed` or `skip` event, and `compare` checks the factor, the label and the style.
  How long the wait itself took may differ between composes.

## See also

- [Brand](brand.md): the skip card's look.
- [Script API](../reference/script-api.md#effects): `speedUp` and `skip`.
