# Story cards

Six cards tell a reel's story around the app: an **intro**, numbered **chapters**, a **feature** with its points, a framed **image**, a **before and after**, and an **outro** with where to go next.

```{raw} html
<video controls preload="metadata" playsinline poster="../../../_static/demos/features/story-cards.jpg" style="width:100%;border-radius:12px">
  <source src="https://cdn.codeonym.work/flow-reel/0/v0.8.0/story-cards.mp4" type="video/mp4">
  <track kind="captions" src="../../../_static/demos/features/story-cards.vtt" srclang="en" label="English">
</video>
```

:::{dropdown} The script of this video
```{literalinclude} ../../demos/features/story-cards.reel.ts
:language: ts
```
:::

## Use it

```ts
export default script({ url: "http://localhost:4173" }, async ({ page, comment, card }) => {
  comment("Orbit 2.4 brings saved views.");
  await card.intro({ kicker: "Orbit 2.4", title: "Saved views", subtitle: "Your filters, one click away" });
  await card.chapter({ title: "Name your view" });                 // "Chapter 01 / 02"
  await page.getByLabel("Name").fill("Active work");
  await card.feature({ title: "One click", points: ["Save any filter", "Share it", "Pin it"], image: "shots/views.png" });
  await card.image("shots/mobile.png", { title: "On your phone too", frame: "phone" });
  await card.compare({ before: "shots/2.3.png", after: "shots/2.4.png", title: "Six filters, or one click" });
  await card.custom("cards/pricing.html", { plan: "Team", price: 12 }, { enter: "zoom" });
  await card.chapter({ title: "Share it", theme: "paper" });
  await page.getByRole("button", { name: "Share" }).click();
  await card.outro({ title: "Try saved views", url: "orbit.dev/views", links: ["Docs", "Changelog"] });
});
```

## Props

| Word | Props |
|---|---|
| `card.intro({ … })` | `title`, `kicker?` (a short line above, in the accent), `subtitle?`, `layout?: "left"` (default) or `"center"` |
| `card.chapter({ … })` | `title`, `subtitle?`. Numbered among the script's chapters by itself: "Chapter 02 / 03". |
| `card.feature({ … })` | `title`, `points` (one to five short lines), `kicker?`, `image?` (shown in a browser window), `imageSide?: "right"` or `"left"` |
| `card.image(image, { … }?)` | `kicker?`, `title?`, `caption?`, `frame?: "browser"` (default), `"phone"` or `"none"`, `fit?: "cover"` or `"contain"`, `url?` (the browser bar's) |
| `card.compare({ … })` | `before`, `after`, `kicker?`, `title?`, `labels?` (two, "Before" and "After" by default) |
| `card.outro({ … })` | `title`, `url?` (shown as a button), `links?` (up to four) |

**Images** are PNG, JPEG, WebP or SVG files in the scripts folder, given relative to the script.

## See also

- [Cards](index.md): options every card takes, and how a card is paced.
- [Brand](../brand.md): the logo on the intro and outro.
