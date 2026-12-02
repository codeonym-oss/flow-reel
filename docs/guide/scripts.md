# Scripts

A **script** is a file in the workspace's scripts folder, named `<name>.reel.ts` (or `.reel.js`), whose default export is
`script(options, body)`. The body is plain Playwright,
plus the flow-reel words. Every word can stand alone, called from the body's context, or be chained on the element it
is about.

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

## Steps and comments

A **comment** is a spoken line. It opens a **step**: the step starts with the next action and takes in every action
until the next comment.

- `comment(text)` returns at once, so don't `await` it.
- Chained, `locator.comment(text)` opens the step at that element's next action.
- Two comments with no action between them make two steps, the first with no action. It is still spoken.
- Actions before the first comment form a step with no comment.
- The video holds a step's last frame until its comment has been spoken, plus 200 ms, so speech is never cut.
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
[Overlays](overlays.md#keys)).

Other calls run as they are, with no pointer motion, and print a warning once per method: `page.evaluate`,
`locator.dispatchEvent` and `page.frame()` (its frames aren't animated). Like
`goto`, `reload`, `goBack` and `goForward`, they still count as actions of their step. Where the viewer should see
an action, prefer a pointer action (`click`, `fill`).

## Waiting

After a step's last action, the composer waits for network quiet (500 ms with no requests, at most 10 s), then
captures another 100 ms. A timeout prints a warning and goes on.

Network quiet doesn't prove your app has finished. **Wait for the visible result yourself** before marking it with a
sound or moving on:

```ts
await page.getByRole("button", { name: "Save" }).click();
await page.getByRole("status").filter({ hasText: "saved" }).waitFor();
sound(Sounds.feedback.SUCCESS);
```

Don't add sleeps. For waits longer than a few seconds, use [`speedUp` or `skip`](picture.md#long-waits).

## Asking a person

Some steps only a person can do: a login with a second factor, a one-time code, a payment. `interrupt` holds the run
there with a message in the studio, and stops the recording until it goes on, so the reel shows none of it:

```ts
await interrupt("Sign in with your test account", { until: page.getByText("Welcome") });
const code = await interrupt("Type the code sent to your phone", { input: "secret" });
await page.getByLabel("Code").fill(code);
```

While it waits, anyone watching the run in the studio can use its app in the live picture, or press **Continue**.
It goes on when:

- someone presses Continue, or types the value it asks for, with `input: "text"` or `"secret"` (typed unseen). The
  value goes to the script and is never written, in the run's folder or anywhere else. Type it only into a password
  field or a [redacted](#keeping-things-private) one: anywhere else would show it, so the step fails.
- the `until` element appears.
- its `timeout` (in milliseconds) runs out, with `autoResolve: true`: then it returns `default`. Without
  `autoResolve`, the run stops. The timeout is `limits.held` by default, and `"never"` waits until someone comes. Once
  someone uses its app, it waits `limits.held` from then, and no longer goes on by itself.

`autoResolve` can't go with `until` or with `"never"`, and with `input` it needs a `default`: those are refused when the
script reaches them. A run started with `--unattended`, or with `FLOW_REEL_UNATTENDED=1` (for CI), has nobody to ask:
an `autoResolve` interrupt goes on at once, and any other fails its step with its message. In a check, the studio
shows the message and Continue, without the app's picture.

## Keeping things private

`redact` covers what the reel mustn't show, such as an email, a balance or a key the app displays:

```ts
await page.getByTestId("account-email").redact();
await page.frameLocator("#billing").getByText(/IBAN/).redact({ style: "blur" });
```

Every element the locator matches is covered for the rest of the run, in its own frame: a black block (the default)
or a blur, drawn in the page itself, so the reel, the studio's live picture and the stills never hold what is under
it. The cover follows the element as the page scrolls and changes, and covers what is inside it. An element the page
adds later is covered from its first frame: while a script has covers, what the page adds shows about a frame late. An
element already there whose text changes so that the locator matches it now is covered from its first frame too: while
a cover finds its elements by text or name (`getByText`, `getByRole` with a name, `getByLabel`, `hasText`), what
changes its text shows about a frame late, so a clock or a counter can flicker. Covers found by `getByTestId`, a role
without a name or CSS leave what changes alone. Inside an editable element, such as a code editor, only the text waits
that frame, and the editor's own page is left as it is, so typing there comes out as typed. A picture that appears
inside an editor isn't held back: it can show for that frame before its cover does.

**Redact at the top of the script.** What the script does before its first action is done before the reel starts, so
those elements are covered from the reel's first frame.

What a script types into a password field or a redacted one is kept only as a mask, as long as the text, in the reel
and the run's files.

## Fixed so every compose is the same

The composer fixes the viewport, the device scale, `prefers-reduced-motion` and `Math.random`'s seed. Two composes of
one script have the same steps, each starting within ±150 ms.

The page's clock is the computer's, so logins, one-time codes and payments work. When the app shows dates and a reel
must show the same ones on every compose, give the script a `date`: the page starts at that date and its clock runs
on from there.

The browser is fresh on every compose, with no cookies, storage or login. Your app's server isn't fixed, though: reset
data a previous run created before composing again.

## Rules for script files

- **Erasable TypeScript only:** no `enum`, `namespace` or parameter properties. Scripts run with Node's type
  stripping.
- **The name** ends in `.reel.ts` or `.reel.js`. Other files in the scripts folder are helpers. Two scripts that would
  give the same reel are refused. Scripts can be in subfolders: `reels/admin/refund.reel.ts` gives
  `reels/out/admin/refund.reel/`.
- **Imports:** only from `flow-reel` and from files in the scripts folder. A run works on its own copy of that folder,
  the only one the composer sees, so every image, card page, logo and font must live in it too.
- A bad option throws where the word is written, naming it.
