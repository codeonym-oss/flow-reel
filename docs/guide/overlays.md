# Overlays

Overlays are drawn over the app while it runs. A **callout** or a **highlight** points at an element, a **lower
third** titles what is on screen, and the **keys** a script presses show as keycaps.

```ts
comment("Saved views are new in Orbit 2.4.");
await lowerThird({ title: "Saved views", subtitle: "New in Orbit 2.4" });

comment("The chart follows whichever view you pick.");
await page.getByTestId("chart").callout("The chart follows the filter", { detail: "Pick a view to see it change" });

await page.getByRole("button", { name: "Share" }).highlight();
```

| Word | Options | Drawn |
|---|---|---|
| `await locator.callout(text, options?)` | `detail?`, `ms?`, `theme?` | A spotlight on the element and a bubble beside it, below or above. |
| `await locator.highlight(options?)` | `ms?`, `theme?` | The spotlight alone. |
| `await lowerThird({ title, … })` | `subtitle?`, `ms?`, `theme?` | A bar at the bottom left of the screen. |

## Keys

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

## How long they show

Each overlay is awaited: the script waits `ms` (1.5 s by default) with it shown. It then stays until the script's
next action, through the hold that lets its step's comment finish. So a callout written after its comment stays up
while the line is spoken.

**Write the comment first and the overlay right after.** The comment explains, and the overlay points.

## The camera

- While a callout or a highlight shows, the camera shows the whole screen, then zooms again after.
- A lower third and keys are drawn on the screen, not on the app, so the camera goes on as before under them.

## Rules

- An element that isn't on screen is scrolled into view first.
- An overlay stops where a card starts.
- Overlays can't go inside `speedUp` or `skip`.
- They follow the [brand](brand.md)'s theme and accent, unless they set their own `theme`.
- The event log records each as an `overlay` event, with its words, its element's box and how long it showed.
  `compare` checks everything but how long.
