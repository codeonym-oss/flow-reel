# Camera, zoom and flash

Every reel is polished without a word in the script: a drawn cursor, click ripples and a camera that zooms in on what you touch. `zoomIn`, `zoomOut` and `flash` direct it where that isn't enough.

```{raw} html
<video controls preload="metadata" playsinline poster="../../_static/demos/features/zoom-and-flash.jpg" style="width:100%;border-radius:12px">
  <source src="https://cdn.codeonym.work/flow-reel/0/v0.8.0/zoom-and-flash.mp4" type="video/mp4">
  <track kind="captions" src="../../_static/demos/features/zoom-and-flash.vtt" srclang="en" label="English">
</video>
```

:::{dropdown} The script of this video
```{literalinclude} ../demos/features/zoom-and-flash.reel.ts
:language: ts
```
:::

## Automatic polish

Without any word in the script, the composer polishes the picture:

- **A drawn cursor**, a white arrow with a dark outline, glides along the logged pointer motion.
- **Click ripples:** a blue ring expands and fades for 400 ms at each click.
- **Zoom on activity:** a click or typing eases the camera in over 650 ms, to at most 4/3 (about 1.33×). The camera
  stays zoomed until 2 s after the latest click or typing, then eases out over 800 ms. More activity extends the zoom.
  Hover and scrolling alone don't trigger it.
- **Follow:** the camera follows the pointer and stays within the recorded page. A large target zooms less, so it
  stays whole in the frame.

The cursor and ripples keep their screen size while the page zooms. The recording's still pictures are made at
2560×1440 (the viewport × 4/3), so zoom up to 4/3 stays sharp in the 1080p video; while the page moves, they are 1080p.

`autoZoom: false` in the script's options turns automatic zoom off for the whole script. The cursor, ripples and
explicit zoom stay.

## Effects

Effects direct the picture where polish isn't enough. Like `comment` and `sound`, each stands alone or chains on the
element it is about.

```ts
export default script({ url: "http://localhost:4173" }, async ({ page, flash, zoomIn, zoomOut }) => {
  await page.getByRole("button", { name: "Save" })
    .zoomIn({ scale: 1.5 })
    .flash()
    .click();
  await page.getByLabel("Name").fill("Ada"); // still zoomed in
  zoomOut();
});
```

| Word | Options (defaults) | When it happens |
|---|---|---|
| `flash(options?)` | `color: "#ffffff"`, `ms: 250` (fade-out) | Standalone: now. Chained: when the action happens. |
| `zoomIn(options?)` | `scale: 4/3` (1 to 2), `ms: 650` | Standalone: on the pointer. Chained: as the pointer heads for the element. |
| `zoomOut(options?)` | `ms: 800` | Standalone: now. Chained: after the action. |

### Zoom

- `zoomIn` **holds the camera until `zoomOut`**, across steps and clicks. Automatic zoom waits meanwhile.
- A second `zoomIn` pans to its new target.
- A zoom still held when the script ends eases out.
- The camera still keeps the cursor in frame. A large element zooms less than `scale`, so it stays whole.
- Above 4/3 the picture is enlarged past the recording's resolution and softens. Use it for small text only.

### When a standalone word happens

When it is called. The hold that lets a step's comment finish comes **after** that step's last action, so a
standalone word written after a step's last action (even after the next `comment`) happens before that hold. To act
at the next scene's start, chain the word on that scene's first action:

```ts
await chart.comment("The chart follows the filter.").zoomIn().hover();

await page.getByRole("button", { name: "Save view" })
  .comment("Save it as a view.")
  .zoomOut()          // after this click, so the chart stays framed through its comment
  .click();
```

## See also

- [Long waits](long-waits.md): `speedUp` and `skip`.
- [Overlays](overlays.md#the-camera): what the camera does under a callout.
