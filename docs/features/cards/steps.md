# Steps cards

A steps card shows a short process: a line draws itself across numbered dots, and each step shows as it reaches it.

```{raw} html
<video controls preload="metadata" playsinline poster="../../../_static/demos/features/steps-card.jpg" style="width:100%;border-radius:12px">
  <source src="https://cdn.codeonym.work/flow-reel/0/v0.8.0/steps-card.mp4" type="video/mp4">
  <track kind="captions" src="../../../_static/demos/features/steps-card.vtt" srclang="en" label="English">
</video>
```

:::{dropdown} The script of this video
```{literalinclude} ../../demos/features/steps-card.reel.ts
:language: ts
```
:::

## Use it

```ts
await card.steps({ title: "Ship a reel", steps: ["Write the script", "Compose it", "Check it in CI", "Share it"] });
```

With `beats`, one sentence per step, each step lights as its sentence starts. Each beat is a step with its caption, as
a comment is, and the card shows until the last one is said:

```ts
await card.steps({ steps: ["Merge", "Tag", "Publish"], beats: ["We merge.", "Then tag the release.", "And publish it."] });
```

## Props

| Word | Props |
|---|---|
| `card.steps({ … })` | `steps` (two to six short texts), `reveal?: "steps"` (default) or `"none"`, `beats?` (one sentence per step), `kicker?`, `title?`. A line draws itself across numbered dots, and each step shows as it reaches it. |

## See also

- [Cards](index.md): options every card takes.
