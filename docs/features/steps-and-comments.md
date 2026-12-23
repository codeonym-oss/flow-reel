# Steps and comments

A **comment** is a line the voice speaks. Each one opens a **step**, and the video holds the step's last frame until its line is spoken, so speech is never cut or rushed.

```{raw} html
<video controls preload="metadata" playsinline poster="../../_static/demos/features/steps-and-comments.jpg" style="width:100%;border-radius:12px">
  <source src="https://cdn.codeonym.work/flow-reel/0/v0.8.0/steps-and-comments.mp4" type="video/mp4">
  <track kind="captions" src="../../_static/demos/features/steps-and-comments.vtt" srclang="en" label="English">
</video>
```

:::{dropdown} The script of this video
```{literalinclude} ../demos/features/steps-and-comments.reel.ts
:language: ts
```
:::

A **comment** is a spoken line. It opens a **step**: the step starts with the next action and takes in every action
until the next comment.

- `comment(text)` returns at once, so don't `await` it.
- Chained, `locator.comment(text)` opens the step at that element's next action.
- Two comments with no action between them make two steps, the first with no action. It is still spoken.
- Actions before the first comment form a step with no comment.
- A comment is followed by a short breath, a little over half a second, and speech is never cut: the video holds the
  step's last frame when needed.
- Each clip is trimmed to its speech, and one that a voice rushed is slowed by up to 15 %, at the same pitch.
- A wait in which nobody speaks, nothing moves and nothing plays over the picture is cut to about a second: a
  `waitForTimeout` doesn't lengthen the video. To rest on a picture, say something over it or show a card or an overlay.
- A blank comment adds no speech and no caption.

## Actions that move the pointer

These actions move a visible pointer to their target, scrolling it into view first: clicks (including their
`button` and `position` options), double-clicks, `hover`, `check`, `fill`, `type`, `pressSequentially` and
`selectOption`.

- Typing, including `page.keyboard.type`, runs at a fixed, readable 60 ms per character. A `delay` passed to a
  typing call is replaced. `timeout` and `force` are kept.
- `fill(value)` clicks the field, clears it and types the value visibly, so a long value takes time on screen. The
  click can trigger the field's own click behaviour.
- Date, time, month, week, color and range inputs can't be typed into: they are filled directly after the pointer
  reaches them.
- `page.mouse.wheel` scrolls smoothly.
- Locators from `getBy*`, chaining, `locator.all()` and frame locators behave the same way.

`press` and `page.keyboard.press` show the keys they press at the bottom of the screen (see
[Overlays](keys.md)).

Other calls run as they are, with no pointer motion, and print a warning once per method: `page.evaluate`,
`locator.dispatchEvent` and `page.frame()` (its frames aren't animated). Like
`goto`, `reload`, `goBack` and `goForward`, they still count as actions of their step. Where the viewer should see
an action, prefer a pointer action (`click`, `fill`).

## Waiting

After a step's last action, the composer waits for network quiet (500 ms with no requests, at most 10 s), then
captures another 100 ms. A timeout prints a warning and goes on.

A request the app repeats on a steady period, as an app that polls does, isn't waited for once it has started three
times the same gap apart. A request off its period, such as a refresh the step asked for, is. A prefetch (a request
sent with `Sec-Purpose: prefetch`, `Purpose: prefetch` or Next.js's `Next-Router-Prefetch: 1`) only warms a cache for
a page the viewer may open next, so it isn't waited for either.

Network quiet doesn't prove your app has finished. **Wait for the visible result yourself** before marking it with a
sound or moving on:

```ts
await page.getByRole("button", { name: "Save" }).click();
await page.getByRole("status").filter({ hasText: "saved" }).waitFor();
sound(Sounds.feedback.SUCCESS);
```

Don't add sleeps. For waits longer than a few seconds, use [`speedUp` or `skip`](long-waits.md).

## See also

- [Voices](voices.md): who speaks the comments.
- [Keys](keys.md): what `press` shows on screen.
- [Long waits](long-waits.md): `speedUp` and `skip` for waits longer than a few seconds.
