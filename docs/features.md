# Every feature

Each of flow-reel's features in a reel of 30 to 60 seconds: what it is, the code, then the feature in action in
Beacon, a small test app. Every reel was composed by flow-reel 0.8.0 with a cloud voice (`x-ai/grok-voice-tts-1.0`,
speaker `rex`, through OpenRouter), and nothing in it was edited by hand. Each one's script is under its video.
The studio, the page in your browser to watch runs, replay reels and change scripts, is shown in [the CLI reference](reference/cli.md#studio).

## The basics

### Getting started

Install, `init`, a first script and `compose`, then the script playing in the app. → [Getting started](getting-started/quickstart.md)

```{raw} html
<video controls preload="metadata" playsinline style="width:100%;border-radius:12px">
  <source src="https://cdn.codeonym.work/flow-reel/0/v0.8.0/getting-started.mp4" type="video/mp4">
  <track kind="captions" src="../_static/demos/features/getting-started.vtt" srclang="en" label="English">
</video>
```

:::{dropdown} The script
```{literalinclude} demos/features/getting-started.reel.ts
:language: ts
```
:::

### Steps and comments

Standalone and chained comments, and how a step holds until its line is spoken. → [Steps and comments](guide/scripts.md#steps-and-comments)

```{raw} html
<video controls preload="metadata" playsinline style="width:100%;border-radius:12px">
  <source src="https://cdn.codeonym.work/flow-reel/0/v0.8.0/steps-and-comments.mp4" type="video/mp4">
  <track kind="captions" src="../_static/demos/features/steps-and-comments.vtt" srclang="en" label="English">
</video>
```

:::{dropdown} The script
```{literalinclude} demos/features/steps-and-comments.reel.ts
:language: ts
```
:::

### Voices

No voice, a cloud voice in `flow-reel.json`, its key saved unseen, and a speaker for one compose. → [Voices](guide/voices.md)

```{raw} html
<video controls preload="metadata" playsinline style="width:100%;border-radius:12px">
  <source src="https://cdn.codeonym.work/flow-reel/0/v0.8.0/voices.mp4" type="video/mp4">
  <track kind="captions" src="../_static/demos/features/voices.vtt" srclang="en" label="English">
</video>
```

:::{dropdown} The script
```{literalinclude} demos/features/voices.reel.ts
:language: ts
```
:::

### Sounds

Sounds chained on an action or standalone, from the three groups. → [Sounds](guide/sounds.md)

```{raw} html
<video controls preload="metadata" playsinline style="width:100%;border-radius:12px">
  <source src="https://cdn.codeonym.work/flow-reel/0/v0.8.0/sounds.mp4" type="video/mp4">
  <track kind="captions" src="../_static/demos/features/sounds.vtt" srclang="en" label="English">
</video>
```

:::{dropdown} The script
```{literalinclude} demos/features/sounds.reel.ts
:language: ts
```
:::

### Zoom and flash

The automatic polish, `zoomIn` held across steps, `zoomOut` and `flash`. → [Zoom and flash](guide/picture.md)

```{raw} html
<video controls preload="metadata" playsinline style="width:100%;border-radius:12px">
  <source src="https://cdn.codeonym.work/flow-reel/0/v0.8.0/zoom-and-flash.mp4" type="video/mp4">
  <track kind="captions" src="../_static/demos/features/zoom-and-flash.vtt" srclang="en" label="English">
</video>
```

:::{dropdown} The script
```{literalinclude} demos/features/zoom-and-flash.reel.ts
:language: ts
```
:::

## Using the app

### Long waits

`speedUp` plays a deploy faster with a badge; `skip` cuts the tests and says how long was cut. → [Long waits](guide/picture.md#long-waits)

```{raw} html
<video controls preload="metadata" playsinline style="width:100%;border-radius:12px">
  <source src="https://cdn.codeonym.work/flow-reel/0/v0.8.0/long-waits.mp4" type="video/mp4">
  <track kind="captions" src="../_static/demos/features/long-waits.vtt" srclang="en" label="English">
</video>
```

:::{dropdown} The script
```{literalinclude} demos/features/long-waits.reel.ts
:language: ts
```
:::

### Overlays

A lower third, a callout with a detail, and a highlight. → [Overlays](guide/overlays.md)

```{raw} html
<video controls preload="metadata" playsinline style="width:100%;border-radius:12px">
  <source src="https://cdn.codeonym.work/flow-reel/0/v0.8.0/overlays.mp4" type="video/mp4">
  <track kind="captions" src="../_static/demos/features/overlays.vtt" srclang="en" label="English">
</video>
```

:::{dropdown} The script
```{literalinclude} demos/features/overlays.reel.ts
:language: ts
```
:::

### Keys

Shortcuts show as keycaps at the bottom of the screen. → [Keys](guide/overlays.md#keys)

```{raw} html
<video controls preload="metadata" playsinline style="width:100%;border-radius:12px">
  <source src="https://cdn.codeonym.work/flow-reel/0/v0.8.0/keys.mp4" type="video/mp4">
  <track kind="captions" src="../_static/demos/features/keys.vtt" srclang="en" label="English">
</video>
```

:::{dropdown} The script
```{literalinclude} demos/features/keys.reel.ts
:language: ts
```
:::

### Redact

A secret covered or blurred on screen, and a password typed as dots. → [Redact](guide/scripts.md#keeping-things-private)

```{raw} html
<video controls preload="metadata" playsinline style="width:100%;border-radius:12px">
  <source src="https://cdn.codeonym.work/flow-reel/0/v0.8.0/redact.mp4" type="video/mp4">
  <track kind="captions" src="../_static/demos/features/redact.vtt" srclang="en" label="English">
</video>
```

:::{dropdown} The script
```{literalinclude} demos/features/redact.reel.ts
:language: ts
```
:::

### A fixed date

The page starts on the same day on every compose. → [A fixed date](guide/scripts.md#fixed-so-every-compose-is-the-same)

```{raw} html
<video controls preload="metadata" playsinline style="width:100%;border-radius:12px">
  <source src="https://cdn.codeonym.work/flow-reel/0/v0.8.0/fixed-date.mp4" type="video/mp4">
  <track kind="captions" src="../_static/demos/features/fixed-date.vtt" srclang="en" label="English">
</video>
```

:::{dropdown} The script
```{literalinclude} demos/features/fixed-date.reel.ts
:language: ts
```
:::

### Music

A track under the whole reel, looped, faded, and lowered under the voice. → [Music](guide/sounds.md#music)

```{raw} html
<video controls preload="metadata" playsinline style="width:100%;border-radius:12px">
  <source src="https://cdn.codeonym.work/flow-reel/0/v0.8.0/music.mp4" type="video/mp4">
  <track kind="captions" src="../_static/demos/features/music.vtt" srclang="en" label="English">
</video>
```

:::{dropdown} The script
```{literalinclude} demos/features/music.reel.ts
:language: ts
```
:::

### Asking a person

`interrupt` holds the run for a person: until an element appears, a value typed, or a timeout that goes on by itself. → [Asking a person](guide/scripts.md#asking-a-person)

```{raw} html
<video controls preload="metadata" playsinline style="width:100%;border-radius:12px">
  <source src="https://cdn.codeonym.work/flow-reel/0/v0.8.0/interrupt.mp4" type="video/mp4">
  <track kind="captions" src="../_static/demos/features/interrupt.vtt" srclang="en" label="English">
</video>
```

:::{dropdown} The script
```{literalinclude} demos/features/interrupt.reel.ts
:language: ts
```
:::

## Cards

### The story cards

`intro`, `chapter`, `feature`, `compare`, `image` and `outro`. → [The story cards](guide/cards.md#the-cards)

```{raw} html
<video controls preload="metadata" playsinline style="width:100%;border-radius:12px">
  <source src="https://cdn.codeonym.work/flow-reel/0/v0.8.0/story-cards.mp4" type="video/mp4">
  <track kind="captions" src="../_static/demos/features/story-cards.vtt" srclang="en" label="English">
</video>
```

:::{dropdown} The script
```{literalinclude} demos/features/story-cards.reel.ts
:language: ts
```
:::

### Code

Part of a file with lines picked out, revealed line by line, and inline code typed. → [Code](guide/cards.md#code)

```{raw} html
<video controls preload="metadata" playsinline style="width:100%;border-radius:12px">
  <source src="https://cdn.codeonym.work/flow-reel/0/v0.8.0/code-card.mp4" type="video/mp4">
  <track kind="captions" src="../_static/demos/features/code-card.vtt" srclang="en" label="English">
</video>
```

:::{dropdown} The script
```{literalinclude} demos/features/code-card.reel.ts
:language: ts
```
:::

### Terminal

Commands typed after a prompt, then their output. → [Terminal](guide/cards.md#terminals)

```{raw} html
<video controls preload="metadata" playsinline style="width:100%;border-radius:12px">
  <source src="https://cdn.codeonym.work/flow-reel/0/v0.8.0/terminal-card.mp4" type="video/mp4">
  <track kind="captions" src="../_static/demos/features/terminal-card.vtt" srclang="en" label="English">
</video>
```

:::{dropdown} The script
```{literalinclude} demos/features/terminal-card.reel.ts
:language: ts
```
:::

### Diagram

Mermaid from a file, built part by part, and an inline sequence diagram. → [Diagram](guide/cards.md#diagrams)

```{raw} html
<video controls preload="metadata" playsinline style="width:100%;border-radius:12px">
  <source src="https://cdn.codeonym.work/flow-reel/0/v0.8.0/diagram-card.mp4" type="video/mp4">
  <track kind="captions" src="../_static/demos/features/diagram-card.vtt" srclang="en" label="English">
</video>
```

:::{dropdown} The script
```{literalinclude} demos/features/diagram-card.reel.ts
:language: ts
```
:::

### Formula

TeX drawn with KaTeX, from a file and inline. → [Formula](guide/cards.md#formulas)

```{raw} html
<video controls preload="metadata" playsinline style="width:100%;border-radius:12px">
  <source src="https://cdn.codeonym.work/flow-reel/0/v0.8.0/formula-card.mp4" type="video/mp4">
  <track kind="captions" src="../_static/demos/features/formula-card.vtt" srclang="en" label="English">
</video>
```

:::{dropdown} The script
```{literalinclude} demos/features/formula-card.reel.ts
:language: ts
```
:::

### Chart

Bar, line and donut charts from the script's data, growing. → [Chart](guide/cards.md#charts)

```{raw} html
<video controls preload="metadata" playsinline style="width:100%;border-radius:12px">
  <source src="https://cdn.codeonym.work/flow-reel/0/v0.8.0/chart-card.mp4" type="video/mp4">
  <track kind="captions" src="../_static/demos/features/chart-card.vtt" srclang="en" label="English">
</video>
```

:::{dropdown} The script
```{literalinclude} demos/features/chart-card.reel.ts
:language: ts
```
:::

### Table

Rows one after another, numbers aligned, a row marked. → [Table](guide/cards.md#tables)

```{raw} html
<video controls preload="metadata" playsinline style="width:100%;border-radius:12px">
  <source src="https://cdn.codeonym.work/flow-reel/0/v0.8.0/table-card.mp4" type="video/mp4">
  <track kind="captions" src="../_static/demos/features/table-card.vtt" srclang="en" label="English">
</video>
```

:::{dropdown} The script
```{literalinclude} demos/features/table-card.reel.ts
:language: ts
```
:::

### Quote

A short quote with a round picture, and a long one whose words get smaller. → [Quote](guide/cards.md)

```{raw} html
<video controls preload="metadata" playsinline style="width:100%;border-radius:12px">
  <source src="https://cdn.codeonym.work/flow-reel/0/v0.8.0/quote-card.mp4" type="video/mp4">
  <track kind="captions" src="../_static/demos/features/quote-card.vtt" srclang="en" label="English">
</video>
```

:::{dropdown} The script
```{literalinclude} demos/features/quote-card.reel.ts
:language: ts
```
:::

### Steps

A line draws itself across numbered dots, or shows them all at once. → [Steps](guide/cards.md)

```{raw} html
<video controls preload="metadata" playsinline style="width:100%;border-radius:12px">
  <source src="https://cdn.codeonym.work/flow-reel/0/v0.8.0/steps-card.mp4" type="video/mp4">
  <track kind="captions" src="../_static/demos/features/steps-card.vtt" srclang="en" label="English">
</video>
```

:::{dropdown} The script
```{literalinclude} demos/features/steps-card.reel.ts
:language: ts
```
:::

### Custom cards and the script's options

Your own HTML card with props, and `url`, `viewport`, `autoZoom`, `date` and `music`. → [Custom cards and the script's options](guide/cards.md#custom-cards)

```{raw} html
<video controls preload="metadata" playsinline style="width:100%;border-radius:12px">
  <source src="https://cdn.codeonym.work/flow-reel/0/v0.8.0/custom-card.mp4" type="video/mp4">
  <track kind="captions" src="../_static/demos/features/custom-card.vtt" srclang="en" label="English">
</video>
```

:::{dropdown} The script
```{literalinclude} demos/features/custom-card.reel.ts
:language: ts
```

`cards/pricing.html`, the card's page:

```{literalinclude} demos/features/cards/pricing.html
:language: html
```
:::

### Every card's options

Four themes, seven transitions and a fixed length. → [Every card's options](guide/cards.md#options-every-card-takes)

```{raw} html
<video controls preload="metadata" playsinline style="width:100%;border-radius:12px">
  <source src="https://cdn.codeonym.work/flow-reel/0/v0.8.0/card-looks.mp4" type="video/mp4">
  <track kind="captions" src="../_static/demos/features/card-looks.vtt" srclang="en" label="English">
</video>
```

:::{dropdown} The script
```{literalinclude} demos/features/card-looks.reel.ts
:language: ts
```
:::

## Your look and the command line

### Brand

Theme, accent, logo, fonts and transitions in `flow-reel.json`, for every reel of the workspace. → [Brand](guide/brand.md)

```{raw} html
<video controls preload="metadata" playsinline style="width:100%;border-radius:12px">
  <source src="https://cdn.codeonym.work/flow-reel/0/v0.8.0/brand.mp4" type="video/mp4">
  <track kind="captions" src="../_static/demos/features/brand.vtt" srclang="en" label="English">
</video>
```

:::{dropdown} The script
```{literalinclude} demos/features/brand.reel.ts
:language: ts
```
:::

### Runs

Detach, watch, wait, cancel, resume and the history. → [Runs](guide/runs.md)

```{raw} html
<video controls preload="metadata" playsinline style="width:100%;border-radius:12px">
  <source src="https://cdn.codeonym.work/flow-reel/0/v0.8.0/runs.mp4" type="video/mp4">
  <track kind="captions" src="../_static/demos/features/runs.vtt" srclang="en" label="English">
</video>
```

:::{dropdown} The script
```{literalinclude} demos/features/runs.reel.ts
:language: ts
```
:::

### Check

A script's steps replayed in the app, with no voice and no video. → [Check](guide/runs.md#check-a-script-against-the-app)

```{raw} html
<video controls preload="metadata" playsinline style="width:100%;border-radius:12px">
  <source src="https://cdn.codeonym.work/flow-reel/0/v0.8.0/check.mp4" type="video/mp4">
  <track kind="captions" src="../_static/demos/features/check.vtt" srclang="en" label="English">
</video>
```

:::{dropdown} The script
```{literalinclude} demos/features/check.reel.ts
:language: ts
```
:::

### Verify and compare

What a reel holds, `verify` and `compare`. → [Verify and compare](guide/reels.md#verify-a-reel)

```{raw} html
<video controls preload="metadata" playsinline style="width:100%;border-radius:12px">
  <source src="https://cdn.codeonym.work/flow-reel/0/v0.8.0/verify-and-compare.mp4" type="video/mp4">
  <track kind="captions" src="../_static/demos/features/verify-and-compare.vtt" srclang="en" label="English">
</video>
```

:::{dropdown} The script
```{literalinclude} demos/features/verify-and-compare.reel.ts
:language: ts
```
:::

### Configuration and keys

`config`, `key`, compose's flags for one run, `init --alias`, `clean` and `notes`. → [Configuration and keys](guide/configuration.md)

```{raw} html
<video controls preload="metadata" playsinline style="width:100%;border-radius:12px">
  <source src="https://cdn.codeonym.work/flow-reel/0/v0.8.0/configuration.mp4" type="video/mp4">
  <track kind="captions" src="../_static/demos/features/configuration.vtt" srclang="en" label="English">
</video>
```

:::{dropdown} The script
```{literalinclude} demos/features/configuration.reel.ts
:language: ts
```
:::

### Exports

Markdown for your docs, a GIF, and a vertical or square reel that follows the camera. → [Exports](guide/reels.md#share-a-reel)

```{raw} html
<video controls preload="metadata" playsinline style="width:100%;border-radius:12px">
  <source src="https://cdn.codeonym.work/flow-reel/0/v0.8.0/exports.mp4" type="video/mp4">
  <track kind="captions" src="../_static/demos/features/exports.vtt" srclang="en" label="English">
</video>
```

:::{dropdown} The script
```{literalinclude} demos/features/exports.reel.ts
:language: ts
```
:::
