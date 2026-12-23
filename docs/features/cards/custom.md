# Custom cards

A custom card is an HTML page of your own, with its own CSS, JavaScript, images and fonts, drawn frame by frame like the built-in cards.

```{raw} html
<video controls preload="metadata" playsinline poster="../../../_static/demos/features/custom-card.jpg" style="width:100%;border-radius:12px">
  <source src="https://cdn.codeonym.work/flow-reel/0/v0.8.0/custom-card.mp4" type="video/mp4">
  <track kind="captions" src="../../../_static/demos/features/custom-card.vtt" srclang="en" label="English">
</video>
```

:::{dropdown} The script of this video
```{literalinclude} ../../demos/features/custom-card.reel.ts
:language: ts
```
:::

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

`window.flowReelDraw`
: A function the page may set to draw itself as a film: it is called for every frame with that frame's exact time in
  milliseconds, and may return a promise. Draw from that time alone, not from the frame before: a long card is drawn
  in several parts at once. Titles, camera moves, particles and canvas scenes all play at 60 fps.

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

## See also

- [Cards](index.md): options every card takes.
- [A launch video](../../tutorials/launch-video.md#the-custom-card).
