# The flow-reel language

**Supported runtime:** `>=0.8.0`

Everything a script can say, and every command, for the runtime versions above. If a word, option or flag is not
on this page, flow-reel doesn't have it: say so instead of inventing it. The plugin's `scripts/preflight.mjs`
reports the project's version and whether it is in this range.

## The words

flow-reel turns a **script** into a **reel**. The **composer** (a container image) **composes** it: it replays the
script in a fresh browser, makes a **recording**, speaks the **comments** with a **voice**, and renders the video.
A script is made of **steps**; a step can carry **comments**, **sounds** and **effects**, show **cards** (designed
screens inserted into the video) and **overlays** (drawn over the app), all in the **brand**'s look. Say these words,
with these meanings, to the person too. Avoid: demo (for the script), scenario, take, narration, SFX, recorder,
slide, title screen, annotation.

## A script

A TypeScript file whose default export is `script(options, body)`. The body is plain Playwright plus the flow-reel
words. Every word can stand alone (from the body's context) or be chained on the locator it is about.

```ts
import { script, Sounds } from "flow-reel";

export default script({ url: "http://localhost:4173/" }, async ({ page, comment, sound }) => {
  comment("Open the settings.");
  await page.getByRole("link", { name: "Settings" }).click();
  await page.getByLabel("Dark mode")
    .comment("Turn on dark mode.")
    .sound(Sounds.controls.TOGGLE)
    .check();
  await page.getByText("Saved").waitFor();
  sound(Sounds.feedback.SUCCESS);
});
```

| Option | Meaning | Default |
|---|---|---|
| `url` | Where the script starts. `localhost` is the machine running the compose. | required |
| `viewport` | `[width, height]` in whole CSS pixels. | `[1920, 1080]` |
| `autoZoom` | `false` turns automatic zoom off; the cursor, ripples and `zoomIn` stay. | `true` |
| `music` | An audio file in the scripts folder (`"sounds/theme.mp3"`), or `{ file, volume }` with `volume` from 0 to 1: under the whole reel, looped or cut, faded, lower while a comment is spoken. Only a track the person may use. | none |
| `date` | The page's date at the start, `"2026-01-05"` or `"2026-01-05T09:00:00Z"`; its clock runs on from there. | the computer's clock |

Rules:
- Erasable TypeScript only: no `enum`, `namespace` or parameter properties.
- A script is a `<name>.reel.ts` file in the workspace's scripts folder (below), or in a folder of it.
- Import only from `flow-reel` and from files in the scripts folder. The composer sees only that folder.
- The composer's browser is fresh: no cookies, no login, no storage from exploring.

## Steps and comments

`comment(text)` opens a step. The step starts with the next action and takes in every action until the next
comment. `comment` returns at once; don't `await` it.

- Chained, `locator.comment(text)` opens the step at that locator's next action.
- Two comments with no action between them make two steps, the first with no action.
- Actions before the first comment form a step with no comment.
- A comment is followed by a short breath, a little over half a second, and speech is never cut: the video holds the
  step's last frame when needed.
- Each clip is trimmed to its speech, and one that a voice rushed is slowed by up to 15 %, at the same pitch.
- A wait in which nobody speaks, nothing moves and nothing plays over the picture is cut to about a second: a
  `waitForTimeout` doesn't lengthen the video. To rest on a picture, say something over it or show a card or an overlay.
- A blank comment adds no speech and no caption.

## Actions that move the pointer

Clicks (with `button`, `position`), double-clicks, `hover`, `check`, `fill`, `type`, `pressSequentially` and
`selectOption` move a visible pointer to their target, scrolling it into view first. Typing runs at 60 ms per
character, including `page.keyboard.type`. `page.mouse.wheel` scrolls smoothly. Locators from `getBy*`, chaining,
`locator.all()` and frame locators behave the same.

- `fill(value)` clicks, clears and types the value visibly, so long values take time on screen.
- Date, time, month, week, color and range inputs are filled directly after the pointer reaches them.
- `press` and `page.keyboard.press` show the keys they press as keycaps at the bottom of the screen for 1.2 s
  (`Ctrl` + `K`, `Esc`); a single character without a modifier shows nothing, and nothing shows inside `speedUp` or
  `skip`. A locator's `press` keeps its chained `sound`, `flash` and `zoomIn`.
- `page.evaluate`, `dispatchEvent` and `page.frame()` run without pointer motion, with a warning. They still count as actions of their step, as do `goto`, `reload`, `goBack`, `goForward`.
- After a step's last action, the composer waits for network quiet (500 ms, at most 10 s). A request the app repeats
  on a steady period (polling) isn't waited for once it has started three times the same gap apart. Network quiet is
  not proof the app finished: wait for the visible result yourself (`await locator.waitFor()`, `expect`-style checks).

## Sounds

Clicks and typing sound by themselves. A sound marks a moment that matters; it is named by a constant:

| Group | Constants |
|---|---|
| `Sounds.feedback` | `SUCCESS`, `ERROR`, `NOTIFICATION` |
| `Sounds.navigation` | `OPEN`, `CLOSE`, `BACK` |
| `Sounds.controls` | `TOGGLE`, `SELECT` |

- `sound(Sounds.feedback.SUCCESS)` plays now and returns at once; it adds no pause and checks nothing.
- `locator.sound(…)` plays when that locator's next action happens (for a click, with the click). A sound within
  150 ms of a click replaces the click's own sound.
- A bare string is a type error. There are no other sounds. Music is the script's `music` option, not a sound.

## Effects

| Word | Options (defaults) | When |
|---|---|---|
| `flash(options?)` | `color: "#ffffff"`, `ms: 250` (fade-out) | Standalone: now. Chained: when the action happens. |
| `zoomIn(options?)` | `scale: 4/3` (from 1 to 2), `ms: 650` | Standalone: on the pointer. Chained: as the pointer heads for the element. |
| `zoomOut(options?)` | `ms: 800` | Standalone: now. Chained: after the action. |

- To show a picture, use `card.image` (Cards, below). `showFrame` was retired in 0.5: a script calling it fails,
  naming `card.image`.
- `zoomIn` holds the camera until `zoomOut`, across steps and clicks; automatic zoom waits meanwhile. A second
  `zoomIn` pans to its new target. A zoom still held at the end eases out. Above 4/3 the picture softens.
- A bad option throws where the word is written.
- **When standalone words happen:** when they are called. The hold that lets a step's comment finish comes after
  that step's last action, so a standalone word written after a step's last action (even after the next `comment`)
  happens before that hold. To act at the next scene's start, chain the word on its first action. A zoom still held
  at the end eases out as the script's actions end, before the last comment finishes.

## Long waits

A wait shows in real time unless its script shortens it. Wrap the wait, and only the wait, in one of two words:

```ts
import { script } from "flow-reel";

export default script({ url: "http://localhost:4173/" }, async ({ page, comment, speedUp, skip }) => {
  comment("Ask the agent, and watch it work through the answer.");
  await page.getByRole("button", { name: "Send" }).click();
  await speedUp(4, () => page.getByText("Done").waitFor({ timeout: 120_000 }));

  comment("The build takes a while; here is the result.");
  await page.getByRole("button", { name: "Build" }).click();
  await skip(() => page.getByText("Build passed").waitFor({ timeout: 300_000 }));
});
```

| Word | Options | In the video |
|---|---|---|
| `await speedUp(factor, fn)` | `factor`: above 1, at most 16, fractions allowed | The stretch plays `factor` times faster (frames dropped, not blended), with a "▶▶ ×4" badge top right. |
| `await skip(fn, options?)` | `label`: the card's words, default `"{duration} skipped"`; `style`: `"clock"` (default) or `"bar"` | The stretch is cut; a card over the blurred frame before it says "38 s skipped" for 1.5 s, in the brand's theme. |

- Either word runs `fn` as one action of the open step. Pass a function (`() => …`), not a promise. Give the wait
  a `timeout` that covers the real wait: Playwright's default is 30 s.
- **Pick by what the viewer should see.** `speedUp` when the progress means something (an answer streaming in, a
  list filling up); `skip` when only the result matters (a build, an upload, a long job).
- **Only actions go inside.** In `speedUp`: actions, sounds, `flash` and zoom, at the faster pace. In `skip`: actions
  and sounds, neither seen nor heard. `comment`, a card, an overlay, another `speedUp` or `skip`, and in `skip` also
  `flash` and zoom, throw where they are written: put them before or after.
- **Speech keeps its speed and is never cut.** A comment written before the wait is spoken over it: over the faster
  stretch (the last frame holds if it runs longer) or over the card (which stays until the comment ends).
- `{duration}` in `label` shows the length cut, in whole seconds: "38 s", "1 min 52 s". A label without it shows as
  written (`{ label: "Later that day" }`).
- A bad factor, a missing function or an empty label throws where the word is written. The event log records each
  as a `speed` or `skip` event; `compare` checks the factor and the label.

## Cards

A card is a designed screen inserted where the script awaits it: the app stops on its frame, the card plays with a
transition in and out, and the app resumes where it left. Each card is one word on `card`:

```ts
import { script } from "flow-reel";

export default script({ url: "http://localhost:4173/" }, async ({ page, comment, card }) => {
  comment("Orbit 2.4 brings saved views.");
  await card.intro({ kicker: "Orbit 2.4", title: "Saved views", subtitle: "Your filters, one click away" });
  await card.chapter({ title: "Save a view" });
  await page.getByLabel("View name").fill("Active work");
  await card.feature({ title: "One click", points: ["Save any filter", "Share it", "Pin it"], image: "shots/views.png" });
  await card.image("shots/mobile.png", { title: "On your phone too", frame: "phone" });
  await card.compare({ before: "shots/2.3.png", after: "shots/2.4.png", title: "Six filters, or one click" });
  await card.custom("cards/pricing.html", { plan: "Team", price: 12 }, { enter: "zoom" });
  await card.outro({ title: "Try saved views", url: "orbit.dev/views", links: ["Docs", "Changelog"] });
});
```

| Word | Props |
|---|---|
| `card.intro({ … })` | `title`, `kicker?` (a short line above, in the accent), `subtitle?`, `layout?: "left"` (default) or `"center"` |
| `card.chapter({ … })` | `title`, `subtitle?`; numbered by itself, "Chapter 02 / 03" |
| `card.feature({ … })` | `title`, `points` (one to five short lines), `kicker?`, `image?` (in a browser window), `imageSide?: "right"` or `"left"` |
| `card.image(image, { … }?)` | `kicker?`, `title?`, `caption?`, `frame?: "browser"` (default), `"phone"` or `"none"`, `fit?: "cover"` or `"contain"`, `url?` (the browser bar's) |
| `card.compare({ … })` | `before`, `after`, `kicker?`, `title?`, `labels?` (two; "Before" and "After") |
| `card.code({ … })` | `code` or `file` (in the scripts folder), `lines?` (one range of the file, `"10-30"`), `language?` (from the file's ending), `label?`, `highlight?` (`"4-6,9"`), `reveal?: "lines"` (default), `"type"` or `"none"`, `kicker?`, `title?` |
| `card.diagram({ … })` | `diagram` (Mermaid) or `file` (a `.mmd` file), `reveal?: "build"` (default) or `"none"`, `beats?` (below), `kicker?`, `title?` |
| `card.formula({ … })` | `formula` (TeX; a blank line starts the next, up to six) or `file` (a `.tex` file), `reveal?: "build"` (default) or `"none"`, `kicker?`, `title?` |
| `card.chart({ … })` | `kind: "bar"`, `"line"` or `"donut"`, `labels` (up to 24), `series` (up to six `{ name?, values }`; one for a donut), `unit?`, `reveal?: "grow"` (default) or `"none"`, `kicker?`, `title?` |
| `card.table({ … })` | `columns` (two to six), `rows` (up to ten, a cell for each column: text or a number), `highlight?` (a row's number, from 1), `reveal?: "rows"` (default) or `"none"`, `kicker?`, `title?` |
| `card.terminal({ … })` | `lines` (`{ command }` typed, `{ output }` shown), `prompt?` (`"$"`), `label?`, `reveal?: "type"` (default) or `"none"`, `kicker?`, `title?` |
| `card.quote({ … })` | `quote`, `author?`, `role?` (under the author), `image?` (the author's picture, shown round); the longer the quote, the smaller its words |
| `card.steps({ … })` | `steps` (two to six short texts), `reveal?: "steps"` (default) or `"none"`, `kicker?`, `title?`, `beats?` (one sentence per step, below); a line draws itself across numbered dots, each step showing as it reaches it |
| `card.outro({ … })` | `title`, `url?` (a button), `links?` (up to four) |
| `card.custom(page, props?, options?)` | any JSON props, for an HTML page of your own |

Every card also takes these options, in its props object (or as `options` for `card.custom`):

| Option | Values | Default |
|---|---|---|
| `ms` | its exact length, 500 to 60000, transitions included | 3 s, or until the comment before it has been spoken |
| `enter`, `exit` | `fade`, `slide`, `wipe`, `zoom`, `blur`, `iris`, `cut` | the brand's, else `fade` |
| `theme` | `ink`, `paper`, `ocean`, `ember` | the brand's, else `ink` |

- **A comment written before a card is spoken over it**, and the card stays until it ends. That is how to pace one.
- Images are PNG, JPEG, WebP or SVG files in the scripts folder, relative to the script. Take them yourself (a
  screenshot while exploring) or ask the person; never invent one.
- The camera eases back to the full screen as a card comes. No cursor or zoom is drawn on a card.
- A wrong prop, option or path throws where the card is written, naming it. Cards can't go inside `speedUp` or `skip`.

### Explaining cards

Code, a diagram, a formula, a chart, a table and a terminal session explain what the app can't show. Each builds while its comment is
spoken (from the end of the way in to 60% of the card), then holds whole:

```ts
import { script } from "flow-reel";

export default script({ url: "http://localhost:4173/" }, async ({ comment, card }) => {
  comment("Install it, and make your project a workspace.");
  await card.terminal({ label: "zsh", lines: [
    { command: "npm install orbit-views" }, { output: "added 3 packages in 1s" },
  ] });
  comment("A view is saved in one call.");
  await card.code({ file: "snippets/save-view.ts", lines: "12-24", highlight: "16-18", title: "Saving a view" });
  comment("The menu asks the API, which writes the view to Postgres.");
  await card.diagram({ title: "How a view is saved", diagram: `flowchart LR
  UI[Views menu] --> API[/views API/] --> DB[(Postgres)]` });
  comment("Opening a filtered list went from 820 to 490 milliseconds.");
  await card.chart({ kind: "bar", title: "Checkout time", unit: "ms", labels: ["2.3", "2.4"],
    series: [{ name: "p95", values: [820, 490] }] });
});
```

- **`card.code`** shows at most 40 lines: take the part that matters with `lines`, and point at the key lines with
  `highlight`; the others dim once it is shown. `language` takes Shiki's names (`ts`, `python`, `shell`, `text`).
- **`card.diagram`** takes any Mermaid diagram (flowchart, sequence, class, state, entity-relationship…). It builds in
  reading order. A Mermaid syntax error throws where the card is written, naming the line.
- **`card.formula`** takes TeX as KaTeX reads it; write it in `String.raw\`…\`` so backslashes stay. TeX KaTeX can't
  read throws where the card is written, with KaTeX's message. One idea per formula, at most six.
- **`card.chart`**: with several series, each needs a `name`. Read data from a file in the script and pass the values.
- **`card.table`** compares: plans, a feature against others, numbers before and after. A column of numbers aligns
  right with thousands grouped; write a number as text (`"$12"`) to show it as written. `highlight` marks the row the
  comment is about.
- **`card.terminal`** runs nothing: it plays what the script writes. At most 24 rows.
- Give each one a comment long enough to read it: the build takes 60% of the card.

### Beats: a diagram or steps told part by part

A comment said over a whole diagram can't say which part it is about. **Beats** tell it part by part: each beat is a
sentence, said while its part builds. A flowchart or sequence diagram takes them, and so do steps:

```ts
import { script } from "flow-reel";

export default script({ url: "http://localhost:4173/" }, async ({ card }) => {
  await card.diagram({ title: "Who talks to whom", diagram: `sequenceDiagram
  participant B as Browser
  participant K as Keycloak
  B->>K: username and password
  K->>B: one-time code`, beats: [
    { through: 3, say: "Two parties: the browser and Keycloak." },
    { through: 4, say: "The browser sends the password." },
    { say: "Keycloak answers with a one-time code." },
  ] });
  await card.steps({ steps: ["Merge", "Tag", "Publish"], beats: ["We merge.", "Then tag the release.", "And publish it."] });
});
```

- A diagram's beat builds the source's lines up to its `through`, counted from 1, the diagram's first line; the last
  beat builds the rest and takes no `through`. The parts build in the source's order: a participant with its box,
  name and life line together, then the messages and notes as written; a flowchart's nodes where first named, its
  edges in order. At least two beats; a beat whose lines draw nothing throws where the card is written.
- A steps card takes one sentence per step; each step lights as its sentence starts.
- Each beat is a step, like a comment's, with a caption. The card stays until the last beat is said, so it takes no
  `ms`; give it no `comment` before it, which would be a step of its own over the app.
- Other diagram types (class, state, timeline…) take no beats: they build in reading order, under one comment.

### Custom cards

`card.custom("cards/pricing.html", props)` draws an HTML page from the scripts folder: its own CSS, JavaScript,
images and fonts, at the reel's size. It is drawn frame by frame on a frozen clock, so `setTimeout`,
`requestAnimationFrame`, `performance.now()` and CSS animations play the same way every time. The network is off:
only the scripts folder loads.

- `data-prop="name"` fills an element with `props.name` (its text, an image's `src`, or a list's items).
- `window.flowReel` holds `props`, `theme` (its colours), `durationMs` and `logo`.
- Always there: the colours `--fr-bg`, `--fr-surface`, `--fr-line`, `--fr-fg`, `--fr-muted`, `--fr-accent`,
  `--fr-on-accent`; the fonts `--fr-font-heading`, `--fr-font-body`, `--fr-font-mono`; the classes `fr-card` (a
  full-screen card), `fr-kicker`, `fr-title`, `fr-title-m`, `fr-subtitle`, `fr-mono`, `fr-muted`, `fr-accent`,
  `fr-surface`, `fr-badge`, `fr-pill`, `fr-logo`, `fr-stack`, `fr-row`, and `fr-enter` with the delays `fr-d1` to
  `fr-d5`. A rem is 1/54 of the screen's height.
- A page that is a film of its own sets `window.flowReelDraw = (ms) => …`, which draws the page as it is `ms`
  milliseconds in, from nothing but `ms`. It is called for every frame with that frame's exact time: titles, camera
  moves, particles or a canvas scene, at 60 fps. Set `ms` in the card's options to the film's length.
- `window.flowReelReady`, a promise, holds the first frame until fonts, images or a layout are ready.
- Build on these, so a custom card matches the built-in ones and follows the brand.

## Overlays

An overlay is drawn over the app while it runs. Each is awaited: the script waits `ms` (1.5 s by default) with it
shown, and it stays until the script's next action, through the hold that lets its step's comment finish.

| Word | Options | Drawn |
|---|---|---|
| `await locator.callout(text, options?)` | `detail?`, `ms?`, `theme?` | A spotlight on the element and a bubble with `text` below or above it |
| `await locator.highlight(options?)` | `ms?`, `theme?` | The spotlight alone |
| `await lowerThird({ title, … })` | `subtitle?`, `ms?`, `theme?` | A title bar at the bottom left of the screen |

- While a callout or a highlight shows, the camera shows the whole screen; it zooms again after.
- Write the comment first and the overlay right after: the comment explains, the overlay points.
- An overlay stops where a card starts, and can't go inside `speedUp` or `skip`.

## Asking a person

Some steps only a person can do: a login with a second factor, a one-time code, a payment. `interrupt` (from the
body's context) holds the run there with its message in the studio, and stops the recording until it goes on, so the
reel leaves that stretch out.

```ts
import { script } from "flow-reel";

export default script({ url: "http://localhost:4173/login" }, async ({ page, interrupt }) => {
  await interrupt("Sign in with your test account", { until: page.getByText("Welcome") });
  const code = await interrupt("Type the code sent to your phone", { input: "secret" });
  await page.getByLabel("Code").fill(code);
});
```

| Option | Meaning |
|---|---|
| `until` | A locator: it goes on once that element is visible, while the person uses the app in the studio. |
| `input` | `"text"` or `"secret"`: it waits for a value and returns it. A secret is never written anywhere. |
| `timeout` | Milliseconds to wait (default `limits.held`), or `"never"`. Without `autoResolve`, the run stops then. |
| `autoResolve` | `true`: it goes on by itself at the timeout, returning `default`. Not with `until` or `"never"`. |
| `default` | What it returns when it goes on by itself; needed with `input` and `autoResolve`. |

- Use it only where a person must act. Never to ask for an API key or a password you could have from the project's
  test data: ask the person in chat instead.
- A secret is typed only into a password field or a redacted one; anywhere else the step fails, naming the field.
- Unattended (`--unattended`, or `FLOW_REEL_UNATTENDED=1` in CI), nobody answers: an `autoResolve` interrupt goes on
  at once with its `default`, and any other fails its step. A script with such an interrupt can't run in CI.

## Keeping things private

`redact`, chained as `await locator.redact(options?)`, covers every element the locator matches, for the rest of the run, in the page
itself: the reel, the live picture and the stills never show what is under it.

```ts
import { script } from "flow-reel";

export default script({ url: "http://localhost:4173/account" }, async ({ page, comment }) => {
  await page.getByTestId("account-email").redact();
  await page.frameLocator("#billing").getByText(/IBAN/).redact({ style: "blur" });
  comment("Your plan and its invoices.");
  await page.getByRole("link", { name: "Billing" }).click();
});
```

- `style`: `"block"` (black, the default) or `"blur"`.
- Redact at the top of the script, before its first action: the reel then starts with it covered.
- An element the page adds later, or whose text changes so that it matches, is covered from its first frame.
- While a cover finds by text or name (`getByText`, `getByRole` with a name, `getByLabel`, `hasText`), what changes
  its text shows about a frame late, so a clock can flicker. Prefer `getByTestId` or CSS for covers when you can.
- What is typed into a password field or a redacted one is kept only as a mask.
- Redact real people's names, emails, balances and keys the app shows; better still, compose with test data.

## The brand

`brand` in `flow-reel.json` sets how every card, overlay and the skip card look; each key is optional, and a card's
or overlay's own `theme`, `enter` and `exit` win:

```json
{ "brand": { "theme": "paper", "accent": "#D6336C", "logo": "brand/logo.svg", "fonts": { "heading": "brand/Display.woff2" }, "enter": "fade", "exit": "fade" } }
```

- `theme`: `ink` (dark, the default), `paper` (light), `ocean` (teal), `ember` (warm). `accent` replaces its accent
  colour. `logo` (SVG, PNG, JPEG or WebP) shows on the intro and the outro. `fonts.heading` and `fonts.body` (WOFF2,
  WOFF, TTF or OTF) replace Inter Tight and Inter. Paths are relative to the scripts folder,
  and inside it.
- Use the product's own colour and logo when the person has them; ask before guessing a brand.

## Polish (automatic, no word needed)

A drawn cursor follows the pointer; each click shows a blue ring for 400 ms. A click or typing zooms the camera in
over 650 ms to at most 4/3, holds until 2 s after the latest click or typing, then eases out over 800 ms. Hover and
scrolling alone don't zoom. Target bounds are taken before the action. An effect overrides polish where it applies;
`autoZoom: false` turns automatic zoom off for the whole script.

## Fixed so every compose is the same

Viewport, device scale, `prefers-reduced-motion` and `Math.random`'s seed. The page's clock is real time, so logins,
one-time codes and payments work; a script's `date` fixes where it starts, for apps that show dates. Two composes of
one script have the same steps, each starting within ±150 ms.

## The workspace

A project is a **workspace** once it has a `flow-reel.json` at its root. `npx flow-reel init` writes it:

```sh
npx flow-reel init --title "Shop"                      # scripts in reels/, reels in reels/out/
npx flow-reel init --title "Shop" --scripts demos      # scripts in demos/, reels in demos/out/
npx flow-reel init --title "Shop" --description "The storefront" --slug shop --output videos   # reels in videos/
npx flow-reel init --alias shop-2                     # this workspace's name on this computer, when its slug is taken
```

- One per project, and committed with the scripts. Without a terminal to ask in, `init` needs `--title`.
- `init` takes over a 0.7 `flow-reel.json` and prints the `git mv` lines that rename its scripts. Ask before running
  it in a project that has one.
- `--slug` is the workspace's name in commands; if it is taken on this computer, `flow-reel init --alias <name>`.

## Commands

```sh
npx flow-reel compose reels/settings.reel.ts             # writes reels/out/settings.reel/
npx flow-reel compose reels/settings.reel.ts --detach    # starts it and returns; it goes on by itself
npx flow-reel compose reels/settings.reel.ts --no-sound  # mutes every sound; they stay in the event log
npx flow-reel compose reels/settings.reel.ts --speaker Serena --language english
npx flow-reel compose reels/settings.reel.ts --voice openai --speaker nova   # a cloud voice; needs OPENAI_API_KEY saved
npx flow-reel verify reels/out/settings.reel
npx flow-reel compare reels/out/a.reel reels/out/b.reel
```

- `compose` flags: `--detach`, `--no-sound`, `--unattended`, `--out <dir>`, `--integration <name>`, `--voice <name>`,
  `--speaker <name>`, `--language <name>`, `--model <id>`, `--base-url <url>`, `--save-config` (not with
  `--detach`). Nothing else: no duration, camera or export flags. Music is the script's `music` option.
- Every command takes `--json` and then prints JSON lines.
- Exit codes: 0 done, 1 failed, 2 wrong arguments, 3 the run stopped, 4 it was cancelled.
- `verify`: 0 when the reel matches its manifest, 1 naming each missing, extra or changed file, 2 when it isn't a
  reel. No Docker needed.
- `compare`: 0 match, 1 different, 2 invalid. It compares steps, comments, the voice, audio hashes, step starts
  (±150 ms) and effects; not pixels, sounds or MP4 bytes.

### More commands

```sh
npx flow-reel check reels/settings.reel.ts      # replays the steps in the app: no voice, no video; fails on a missing target
npx flow-reel clean                             # removes finished runs' recordings and videos, after asking; --yes, --all
npx flow-reel config list                       # every setting that applies here, and its level: local, global or default
npx flow-reel config get voice.speaker
npx flow-reel config set voice.speaker nova     # this workspace's flow-reel.json (--local, the default inside one); --global for every workspace
npx flow-reel config unset voice.speaker
npx flow-reel key set OPENAI_API_KEY --global   # typed hidden by the person, or --stdin; never an argument
npx flow-reel key list                          # names, scopes and servers only, never a value
npx flow-reel key remove OPENAI_API_KEY --global
npx flow-reel notes settings                    # the reel's open notes from the studio, as one request
npx flow-reel studio                            # the studio in the browser; --port, --no-open
npx flow-reel voice start|stop|status           # the built-in local voice's server
```

- `check` takes `--detach`, `--unattended` and `--integration`. It is the quick test after an app change: a failed
  check names the step whose target is gone and keeps a picture of the page. Then fix the script and compose.
- Never run `key set` for the person: they type the key themselves (`! npx flow-reel key set <NAME>` in the session).
- `clean` asks before it removes anything; don't pass `--yes` without the person's say-so.

## Runs

Each compose is a **run**, with a process of its own: it records, voices, plans, renders and publishes. Name it by its
script (`settings`, the latest run) or by its number (`12`).

```sh
npx flow-reel runs                # the workspace's runs, and what can be done with each
npx flow-reel wait settings       # waits for its end; the exit code says how it ended
npx flow-reel watch settings      # shows it until its end
npx flow-reel logs settings       # what its script, browser and renderer printed
npx flow-reel cancel settings
npx flow-reel resume settings     # a run that stopped or failed goes on from where it was cut off
```

- **A run that stopped or failed is resumed, not composed again**, when the script needn't change: what it finished is
  kept, and the app's data isn't changed a second time. `resume` uses the script the run started with, so a changed
  script needs a new `compose`.
- A recording is never repeated by itself. If it is missing, `resume` refuses and says which `compose` to run.
- Recording, rendering and the local voice wait for other runs' to finish; the waiting run says which.
- A long compose: start it with `--detach`, then `wait`.
- A failed, stopped or cancelled run leaves the previous reel as it was, and nothing in the project.

## Settings (`flow-reel.json` at the workspace's root)

```json
{
  "version": 2,
  "workspace": { "id": "k3v9q2m7x5ta", "slug": "shop", "title": "Shop" },
  "scripts": "reels",
  "output": "reels/out",
  "integration": "playwright",
  "voice": { "adapter": "qwen3-tts-0.6b", "speaker": "Ryan", "language": "english" }
}
```

`init` writes it, with the workspace's `id`: never write or copy one by hand. Flags win over the file, the file over
defaults. `--save-config` writes a successful compose's integration and voice to it. It also takes `brand` (above),
`limits` (`record`, `voice`, `render`: minutes, 60, 60 and 120) and `keepRuns` (how many finished runs of each script
keep their large files, 5).

| Setting | Values | Default |
|---|---|---|
| integration | `playwright` | `playwright` |
| voice | `qwen3-tts-0.6b` (local, CPU, no key), or a cloud voice (below) | none: a silent reel, with captions |
| speaker | local: `Aiden`, `Dylan`, `Eric`, `Ono_Anna`, `Ryan`, `Serena`, `Sohee`, `Uncle_Fu`, `Vivian`; cloud: any of the provider's | `Ryan`; cloud: below |
| language | local: `chinese`, `english`, `french`, `german`, `italian`, `japanese`, `korean`, `portuguese`, `russian`, `spanish`; cloud: `auto` or an ISO 639-1 code | `english`; cloud: `auto` |
| model | cloud only: any of the provider's | below |
| key | cloud only: `{ "name", "scope" }` of a key saved with `flow-reel key set`, scope `global` or `local` | the usual key below, global |
| baseUrl | cloud only: the provider's endpoint, a proxy, or an OpenAI-compatible server | the provider's |

The local voice runs on the CPU: expect about a minute per short comment on a laptop, and several GB of memory. A
cloud voice speaks a whole script in seconds, and needs a key and a network:

| voice | Default model | Default speaker | Usual key |
|---|---|---|---|
| `openai` | `gpt-4o-mini-tts` | `coral` | `OPENAI_API_KEY` |
| `gemini` | `gemini-3.8-flash-tts` | `Kore` | `GEMINI_API_KEY` |
| `openrouter` | `google/gemini-3.8-flash-tts` | `Kore` | `OPENROUTER_API_KEY` |
| `together` | `canopylabs/orpheus-3b-0.1-ft` | `tara` | `TOGETHER_API_KEY` |
| `groq` | `canopylabs/orpheus-v1-english` | `troy` | `GROQ_API_KEY` |
| `elevenlabs` | `eleven_multilingual_v2` | `JBFqnCBsd6RMkjVDRZzb` (a voice ID) | `ELEVENLABS_API_KEY` |
| `openai-compatible` | none: set `model` and `baseUrl` | `alloy` | none: set `key` if the server needs one |

```json
{ "voice": { "adapter": "openai", "model": "gpt-4o-mini-tts", "speaker": "coral", "key": { "name": "OPENAI_API_KEY", "scope": "global" } } }
```

- **The key never goes in a file, and never through you.** `flow-reel.json` names the key (`key`); a file with
  `apiKey` is refused. The person saves it in their own terminal, `npx flow-reel key set OPENAI_API_KEY`, which asks
  for it without showing it. Don't ask them to paste the key into the conversation, don't run `key set` with a value,
  and don't print one. An exported variable isn't read.
- **A key goes only to the server it was saved for.** A voice whose `baseUrl` points elsewhere is refused before the
  run starts; a key for another server is the person's choice (`flow-reel key set <NAME> --server <url>`), never
  yours.
- flow-reel passes a cloud voice's model, speaker and language on unchecked: a wrong one fails with the provider's
  own message. Only Together AI and ElevenLabs use the language; the others detect it from the text.
- Comments go four at a time; rate limits and server errors are retried. A rejected key fails at once, naming the
  key. Claude isn't a voice: Anthropic has no speech API.

An unchanged comment with unchanged voice settings (adapter, model, speaker, language) reuses its clip from the
previous reel (the reel cache), so recomposing after a small change speaks only the changed lines, and a cloud voice
bills only those. Deleting the reel deletes its cache.

## The reel

`<name>.reel/` in the workspace's output folder, or in `--out`:

| File | What it is |
|---|---|
| `video.mp4` | 1920×1080, 60 fps, speech and sounds. |
| `transcript.json` | Each step's `comment`, `startMs`, `actionEndMs`, `endMs` on the video's timeline. |
| `events.json` | Pointer moves, clicks, typing, scrolls, sounds, effects, speed-ups, skips, cards and overlays, timed the same way. |
| `focus.json` | Where the camera looks, every 100 ms, in the video's pixels; `null` over a card. The vertical and square exports follow it. |
| `captions.srt`, `captions.vtt` | The comments as captions. |
| `audio/NNN.wav` | Each step's speech clip. |
| `manifest.json` | Every file with its size and SHA-256, the script, composer version, integration, voice. |

`npx flow-reel export <script> --<format>` writes a file made from the reel beside it, never changing the reel:

| Format | File | For |
|---|---|---|
| `--md` | `<name>.md` | Docs: the video and what is said, timed. |
| `--gif` | `<name>.gif` | A pull request: 800 px wide, at most 10 MB. |
| `--vertical` | `<name>.vertical.mp4` | Phones and stories: 1080×1920, cropped along `focus.json`, cards shown whole, captions burned in. |
| `--square` | `<name>.square.mp4` | Feeds: 1080×1080, the same way. |

The GIF, vertical and square exports are runs in the composer image, like a compose: `--detach`, `watch` and `cancel`
work on them.

## Platforms

Linux with Docker or Podman: the container shares the host's network, so `localhost` works. macOS and Windows
with Docker Desktop: `localhost` is mapped to the host; not yet tested by flow-reel's CI.
