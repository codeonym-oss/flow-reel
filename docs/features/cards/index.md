# Cards

Cards are designed screens inserted into the reel: an intro, chapters, a feature, a framed screenshot, a before and
after, an outro, or a card of your own written in HTML. Each is one word on `card`, awaited where it shows. The app
stops on its frame, the card plays with a transition in and out, and the app resumes where it left off.

```{raw} html
<video controls preload="metadata" playsinline poster="../../_static/demos/features/card-looks.jpg" style="width:100%;border-radius:12px">
  <source src="https://cdn.codeonym.work/flow-reel/0/v0.8.0/card-looks.mp4" type="video/mp4">
  <track kind="captions" src="../../_static/demos/features/card-looks.vtt" srclang="en" label="English">
</video>
```

:::{dropdown} The script of this video
```{literalinclude} ../../demos/features/card-looks.reel.ts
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

## The cards

::::{grid} 1 2 2 3
:gutter: 3

:::{grid-item-card} Story cards
:link: story
:link-type: doc
:img-top: ../../_static/demos/features/story-cards.jpg

`intro`, `chapter`, `feature`, `image`, `compare`, `outro`
:::

:::{grid-item-card} Code
:link: code
:link-type: doc
:img-top: ../../_static/demos/features/code-card.jpg

Part of a file, its lines picked out
:::

:::{grid-item-card} Terminal
:link: terminal
:link-type: doc
:img-top: ../../_static/demos/features/terminal-card.jpg

Commands typed, then their output
:::

:::{grid-item-card} Diagram
:link: diagram
:link-type: doc
:img-top: ../../_static/demos/features/diagram-card.jpg

Mermaid, built part by part
:::

:::{grid-item-card} Formula
:link: formula
:link-type: doc
:img-top: ../../_static/demos/features/formula-card.jpg

TeX, drawn with KaTeX
:::

:::{grid-item-card} Chart
:link: chart
:link-type: doc
:img-top: ../../_static/demos/features/chart-card.jpg

Bar, line and donut charts
:::

:::{grid-item-card} Table
:link: table
:link-type: doc
:img-top: ../../_static/demos/features/table-card.jpg

Rows one after another, a row marked
:::

:::{grid-item-card} Quote
:link: quote
:link-type: doc
:img-top: ../../_static/demos/features/quote-card.jpg

What someone said, with their picture
:::

:::{grid-item-card} Steps
:link: steps
:link-type: doc
:img-top: ../../_static/demos/features/steps-card.jpg

A short process, step by step
:::

:::{grid-item-card} Custom
:link: custom
:link-type: doc
:img-top: ../../_static/demos/features/custom-card.jpg

An HTML page of your own
:::
::::

## Options every card takes

In its props object, or as `options` for `card.custom`:

| Option | Values | Default |
|---|---|---|
| `ms` | the exact length, 500 to 60000, transitions included | 3 s, or until the comment before it has been spoken |
| `enter`, `exit` | `fade`, `slide`, `wipe`, `zoom`, `blur`, `iris`, `cut` | the brand's, else `fade` |
| `theme` | `ink`, `paper`, `ocean`, `ember` | the brand's, else `ink` |

- **A comment written just before a card is spoken over it**, and the card stays until it ends. That's how to pace
  one.
- The camera eases back to the full screen as a card comes, so the transition starts from what was on screen. No
  cursor or zoom is drawn on a card.
- **Images** are PNG, JPEG, WebP or SVG files in the scripts folder, given relative to the script.
- A wrong prop, option or path throws where the card is written, naming it.
- Cards can't go inside `speedUp` or `skip`.
- The event log records each card as a `card` event, with its props, its look and the hash of each file it uses.
  `compare` checks them.

## See also

- [Brand](../brand.md): the theme, accent, logo and fonts every card follows.
- [Script API](../../reference/script-api.md#cards): every card's props on one page.

```{toctree}
:hidden:

story
code
terminal
diagram
formula
chart
table
quote
steps
custom
```
