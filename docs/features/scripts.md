# Scripts

A **script** is a file in the workspace's scripts folder, named `<name>.reel.ts` (or `.reel.js`), whose default export is
`script(options, body)`. The body is plain Playwright,
plus the flow-reel words. Every word can stand alone, called from the body's context, or be chained on the element it
is about.

```{raw} html
<video controls preload="metadata" playsinline poster="../../_static/demos/features/getting-started.jpg" style="width:100%;border-radius:12px">
  <source src="https://cdn.codeonym.work/flow-reel/0/v0.8.0/getting-started.mp4" type="video/mp4">
  <track kind="captions" src="../../_static/demos/features/getting-started.vtt" srclang="en" label="English">
</video>
```

:::{dropdown} The script of this video
```{literalinclude} ../demos/features/getting-started.reel.ts
:language: ts
```
:::

## Use it

```ts
// reels/settings.reel.ts
import { script, Sounds } from "flow-reel";

export default script({ url: "http://localhost:4173" }, async ({ page, comment }) => {
  comment("Open the settings page.");
  await page.getByRole("link", { name: "Settings" }).click();
  await page.getByLabel("Dark mode")
    .comment("Turn on dark mode.")
    .sound(Sounds.controls.TOGGLE)
    .check();
});
```

## Options

| Option | Meaning | Default |
|---|---|---|
| `url` | Where the script starts. `localhost` reaches the app running on your machine. | required |
| `viewport` | `[width, height]` in whole CSS pixels. | `[1920, 1080]` |
| `autoZoom` | `false` turns automatic zoom off. The cursor, ripples and `zoomIn` stay. | `true` |
| `date` | The page's date at the start, as `"2026-01-05"` or `"2026-01-05T09:00:00Z"`. Its clock runs on from there. | the computer's clock |

## The body's context

The body receives `page` (a Playwright `Page`) and the standalone words: `comment`, `sound`, `flash`, `zoomIn`,
`zoomOut`, `speedUp`, `skip`, `card`, `lowerThird` and `interrupt`. Take only the ones you use:

```ts
export default script({ url }, async ({ page, comment, card, speedUp }) => { /* ... */ });
```

Locators gain the chained words: `.comment()`, `.sound()`, `.flash()`, `.zoomIn()`, `.zoomOut()`, `.callout()`,
`.highlight()` and `.redact()`.

## Rules for script files

- **Erasable TypeScript only:** no `enum`, `namespace` or parameter properties. Scripts run with Node's type
  stripping.
- **The name** ends in `.reel.ts` or `.reel.js`. Other files in the scripts folder are helpers. Two scripts that would
  give the same reel are refused. Scripts can be in subfolders: `reels/admin/refund.reel.ts` gives
  `reels/out/admin/refund.reel/`.
- **Imports:** only from `flow-reel` and from files in the scripts folder. A run works on its own copy of that folder,
  the only one the composer sees, so every image, card page, logo and font must live in it too.
- A bad option throws where the word is written, naming it.

## See also

- [Steps and comments](steps-and-comments.md): what a comment opens, and how its step is timed.
- [Script API](../reference/script-api.md): every word, option and default on one page.
- [Your first reel](../tutorials/first-reel.md): a script written step by step.
