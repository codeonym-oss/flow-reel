# Cards

Cards are designed screens inserted into the reel: an intro, chapters, a feature, a framed screenshot, a before and
after, an outro, or a card of your own written in HTML. Each is one word on `card`, awaited where it shows. The app
stops on its frame, the card plays with a transition in and out, and the app resumes where it left off.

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

| Word | Props |
|---|---|
| `card.intro({ … })` | `title`, `kicker?` (a short line above, in the accent), `subtitle?`, `layout?: "left"` (default) or `"center"` |
| `card.chapter({ … })` | `title`, `subtitle?`. Numbered among the script's chapters by itself: "Chapter 02 / 03". |
| `card.feature({ … })` | `title`, `points` (one to five short lines), `kicker?`, `image?` (shown in a browser window), `imageSide?: "right"` or `"left"` |
| `card.image(image, { … }?)` | `kicker?`, `title?`, `caption?`, `frame?: "browser"` (default), `"phone"` or `"none"`, `fit?: "cover"` or `"contain"`, `url?` (the browser bar's) |
| `card.compare({ … })` | `before`, `after`, `kicker?`, `title?`, `labels?` (two, "Before" and "After" by default) |
| `card.code({ … })` | `code` or `file` (in the scripts folder), `lines?` (one range of the file, such as `"10-30"`), `language?` (from the file's ending by default), `label?`, `highlight?` (`"4-6,9"`, a number or a list), `reveal?: "lines"` (default), `"type"` or `"none"`, `kicker?`, `title?` |
| `card.diagram({ … })` | `diagram` (Mermaid) or `file` (a `.mmd` file in the scripts folder), `reveal?: "build"` (default) or `"none"`, `kicker?`, `title?` |
| `card.formula({ … })` | `formula` (TeX; a blank line starts the next, up to six) or `file` (a `.tex` file in the scripts folder), `reveal?: "build"` (default) or `"none"`, `kicker?`, `title?` |
| `card.chart({ … })` | `kind: "bar"`, `"line"` or `"donut"`, `labels` (up to 24), `series` (up to six `{ name?, values }`, one for a donut), `unit?`, `reveal?: "grow"` (default) or `"none"`, `kicker?`, `title?` |
| `card.table({ … })` | `columns` (two to six), `rows` (up to ten, a cell for each column: text or a number), `highlight?` (a row's number, from 1), `reveal?: "rows"` (default) or `"none"`, `kicker?`, `title?` |
| `card.terminal({ … })` | `lines` (`{ command }` typed, `{ output }` shown), `prompt?` (`"$"` by default), `label?` (the window's tab), `reveal?: "type"` (default) or `"none"`, `kicker?`, `title?` |
| `card.quote({ … })` | `quote`, `author?`, `role?` (under the author), `image?` (the author's picture, shown round). The longer the quote, the smaller its words. |
| `card.steps({ … })` | `steps` (two to six short texts), `reveal?: "steps"` (default) or `"none"`, `kicker?`, `title?`. A line draws itself across numbered dots, and each step shows as it reaches it. |
| `card.outro({ … })` | `title`, `url?` (shown as a button), `links?` (up to four) |
| `card.custom(page, props?, options?)` | any JSON props, for an HTML page of your own |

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

## Code

```ts
await card.code({ file: "snippets/save-view.ts", lines: "12-24", highlight: "16-18", title: "Saving a view" });
await card.code({ code: "npm install flow-reel", language: "shell", reveal: "type" });
```

- The code is highlighted in the theme's colours, keywords in its accent. It shrinks to fit its window; at most 40
  lines are shown.
- It builds from the end of the way in until 60% of the card's length, then the `highlight`ed lines are picked out and
  the others dim. Give the card a comment, or `ms`, long enough to read it.
- A part of a file keeps the file's line numbers, and loses its common indent.
- `language` takes [Shiki's names](https://shiki.style/languages) and aliases; `text` shows it plain.

## Diagrams

```ts
await card.diagram({ title: "How a view is saved", diagram: `flowchart LR
  UI[Views menu] --> API[/views API/] --> DB[(Postgres)]` });
await card.diagram({ file: "diagrams/checkout.mmd" });
```

- Any [Mermaid](https://mermaid.js.org/intro/) diagram: flowcharts, sequence, class, state and entity-relationship
  diagrams, timelines and the rest. It is drawn in the card's theme and fonts, and fills the card.
- It builds part by part in reading order (left to right in a wide diagram, top to bottom in a tall one), edges drawn
  as lines, from the end of the way in until 60% of the card's length; then it holds whole.
- A syntax error stops the compose where the script calls `card.diagram`, with Mermaid's message, which names the
  line.

## Formulas

```ts
await card.formula({ title: "Why it adds up", formula: String.raw`\sum_{i=1}^{n} i = \frac{n(n+1)}{2}

E = mc^2` });
await card.formula({ file: "formulas/cost.tex", reveal: "none" });
```

- TeX as [KaTeX](https://katex.org/docs/supported) draws it: fractions, sums, integrals, matrices, `aligned` and the
  rest. `String.raw` keeps the backslashes as typed. It is drawn in the card's text colour with KaTeX's own fonts,
  centred, and shrunk until the widest formula fits.
- A blank line starts the next formula, up to six. They appear one after another, from the end of the way in until
  60% of the card's length; `reveal: "none"` shows them all at once.
- TeX KaTeX can't read stops the compose where the script calls `card.formula`, with KaTeX's message.

## Charts

```ts
await card.chart({ kind: "bar", title: "Checkout time", unit: "ms", labels: ["2.3", "2.4"],
  series: [{ name: "p50", values: [380, 210] }, { name: "p95", values: [820, 490] }] });
await card.chart({ kind: "donut", title: "Where views are saved", labels: ["Sidebar", "Toolbar"], series: [{ values: [620, 290] }] });
```

- Bars grow, lines draw, a donut fills slice by slice, from the end of the way in until 60% of the card's length.
  Values are labelled with their `unit`: `"ms"` writes "490 ms", `"%"` writes "40%".
- The first series is in the theme's accent; the others in colours that stay apart from it. With several series, each
  needs a `name`, for the legend.
- A donut takes one series, its values 0 or more, and shows each label's share and the total.
- Data from a file: read it in the script and pass the values.

## Terminals

```ts
await card.terminal({ title: "Install", label: "zsh", lines: [
  { command: "npm install flow-reel" }, { output: "added 12 packages in 2s" },
  { command: "npx flow-reel init" }, { output: "Orbit (orbit) is a workspace now" },
] });
```

- Each command is typed after the prompt, behind a caret, then its output appears; the session plays from the end of
  the way in until 60% of the card's length, then holds with the caret blinking.
- Nothing runs: the session is what the script writes. An output may hold several lines; at most 24 rows are shown,
  sized to fit the window.

## Tables

```ts
await card.table({ title: "Plans", highlight: 2, columns: ["Plan", "Seats", "Price / month"], rows: [
  ["Free", 1, 0], ["Team", 10, 12], ["Business", 1000, 39.5],
] });
```

- The rows appear one after another from the end of the way in until 60% of the card's length, then the table holds.
- A column of numbers only aligns right, in the mono font, with thousands grouped (`1,000`). Write a number as text
  (`"1.0"`, `"$12"`) to show it as written.
- `highlight` marks one row in the accent: the plan to pick, the release that got faster.
- At most six columns and ten rows, sized to fit the card. Without a title, the table sits in the middle.

## Custom cards

A custom card is an HTML page in the scripts folder, with its own CSS, JavaScript, images and fonts, laid out at
the reel's size. The composer draws it frame by frame on a frozen clock, so `setTimeout`, `requestAnimationFrame`,
`performance.now()`, CSS animations and transitions all play the same way every time. The network is off: the page
loads only files from the scripts folder.

```html
<!doctype html>
<html><head><style>.price { font-size: 6rem }</style></head>
<body>
  <div class="fr-card">
    <span class="fr-kicker fr-enter">Pricing</span>
    <h1 class="fr-title fr-enter fr-d1" data-prop="plan">Plan</h1>
    <b class="price fr-enter fr-d2">$<span id="price">0</span></b>
  </div>
  <script>
    // Counts up to the price over a second.
    const { price } = window.flowReel.props, start = performance.now();
    requestAnimationFrame(function tick(now) {
      const k = Math.min(1, (now - start) / 1000);
      document.getElementById("price").textContent = Math.round(price * k);
      if (k < 1) requestAnimationFrame(tick);
    });
  </script>
</body></html>
```

```ts
await card.custom("cards/pricing.html", { plan: "Team", price: 12 }, { enter: "zoom", ms: 4000 });
```

What a custom card's page gets:

`data-prop="name"`
: Fills the element with `props.name`: its text, an image's `src`, or a list's items.

`window.flowReel`
: `props`, `theme` (its colours), `durationMs`, `enterMs` (how long its way in takes) and `logo`.

`window.flowReelReady`
: A promise the page may set, at the top of a script, when it lays itself out asynchronously. The composer moves the
  card's clock on until it settles, then draws the first frame; if it rejects, the reel fails with its message. It
  must settle within 30 s.

Colours
: `--fr-bg`, `--fr-surface`, `--fr-line`, `--fr-fg`, `--fr-muted`, `--fr-accent`, `--fr-on-accent`, from the theme
  and the brand.

Fonts
: `--fr-font-heading`, `--fr-font-body`, `--fr-font-mono`.

Classes
: `fr-card` (a full-screen card), `fr-kicker`, `fr-title`, `fr-title-m`, `fr-subtitle`, `fr-mono`, `fr-muted`,
  `fr-accent`, `fr-surface`, `fr-badge`, `fr-pill`, `fr-logo`, `fr-stack`, `fr-row`. `fr-enter`, with the delays
  `fr-d1` to `fr-d5`, brings things in one after another.

Sizes
: A rem is 1/54 of the screen's height, so a card fits any viewport.

Build on these, so a custom card matches the built-in ones and follows the brand.
