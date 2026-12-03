# Verify and compare

`verify` proves a reel is whole and unaltered. `compare` proves two reels of one script match. Both run on your computer, without Docker.

```{raw} html
<video controls preload="metadata" playsinline poster="../../_static/demos/features/verify-and-compare.jpg" style="width:100%;border-radius:12px">
  <source src="https://cdn.codeonym.work/flow-reel/0/v0.8.0/verify-and-compare.mp4" type="video/mp4">
  <track kind="captions" src="../../_static/demos/features/verify-and-compare.vtt" srclang="en" label="English">
</video>
```

:::{dropdown} The script of this video
```{literalinclude} ../demos/features/verify-and-compare.reel.ts
:language: ts
```
:::

## Verify a reel

```sh
npx flow-reel verify reels/out/settings.reel
```

This checks the reel against its manifest: every listed file is present with its size and hash, and nothing else is
there. It runs on the host without Docker.

| Exit | Meaning |
|---|---|
| 0 | The reel is whole. |
| 1 | A file is missing, extra or changed (each is named). |
| 2 | The folder isn't a reel, or its manifest is invalid. |

The manifest proves a reel is whole and unaltered. It doesn't prove two reels are the same, since the video's bytes
differ on every compose. That's what `compare` is for.

## Compare two reels

```sh
npx flow-reel compare reels/out/a.reel /tmp/a.reel
```

`compare` runs on the host without Docker or FFmpeg. It verifies both reels first, then checks that they match:

- video size and frame rate;
- the steps, in order, with exactly the same comments;
- the voice, and each clip's hash and duration;
- each step's start, within ±150 ms;
- the effects: the same `autoZoom`, and the same flashes, zooms, speed-ups, skips, cards and overlays in order, with
  equal options and image hashes, each starting within ±150 ms.

Clicks, moves, typing, scrolls and sounds aren't compared, and neither are pixels or the MP4's bytes. Script, image
and output paths may differ.

| Exit | Meaning |
|---|---|
| 0 | The reels match. |
| 1 | Both are valid, and they differ (the step or file is named). |
| 2 | Invalid input, failed sync or a usage error. |

## See also

- [The same on every compose](same-every-time.md): what the composer fixes.
- [Check reels in CI](../recipes/check-reels-in-ci.md).
