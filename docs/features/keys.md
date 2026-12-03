# Keys

Shortcuts a script presses show as keycaps at the bottom of the screen, so the viewer sees what was pressed.

```{raw} html
<video controls preload="metadata" playsinline poster="../../_static/demos/features/keys.jpg" style="width:100%;border-radius:12px">
  <source src="https://cdn.codeonym.work/flow-reel/0/v0.8.0/keys.mp4" type="video/mp4">
  <track kind="captions" src="../../_static/demos/features/keys.vtt" srclang="en" label="English">
</video>
```

:::{dropdown} The script of this video
```{literalinclude} ../demos/features/keys.reel.ts
:language: ts
```
:::

`press` shows the keys it presses at the bottom of the screen, for 1.2 s from the press, over what comes after, or until the next press shows its own:

```ts
comment("Ctrl K opens the command palette from anywhere.");
await page.getByRole("main").press("Control+K");
await page.keyboard.press("Escape");
```

- Every `press` shows its keys: `locator.press`, `page.press` and `page.keyboard.press`. Keys are named as on a
  keyboard: `Ctrl`, `⌘` (`Meta`), `Shift`, `Alt`, `Enter`, `Esc`, `Tab`, `⌫`, the arrows `↑ ↓ ← →`.
- A single character pressed without a modifier (`press("a")`) is typing and shows nothing, so a password never shows.
  Type text with `fill` or `type`.
- Inside `speedUp` or `skip`, nothing is shown.
- Keys are drawn on the screen, like a lower third: the camera goes on under them.

## See also

- [Overlays](overlays.md): callouts, highlights and lower thirds.
- [Steps and comments](steps-and-comments.md#actions-that-move-the-pointer): how typing is shown.
