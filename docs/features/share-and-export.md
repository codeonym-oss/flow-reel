# Share and export

A reel's folder is ready to share as it is. The studio's Share tab and `flow-reel export` make what else a reel is shared as: Markdown for your docs, a GIF for a pull request, a vertical or square reel, a poster and chapters.

```{raw} html
<video controls preload="metadata" playsinline poster="../../_static/demos/features/exports.jpg" style="width:100%;border-radius:12px">
  <source src="https://cdn.codeonym.work/flow-reel/0/v0.8.0/exports.mp4" type="video/mp4">
  <track kind="captions" src="../../_static/demos/features/exports.vtt" srclang="en" label="English">
</video>
```

:::{dropdown} The script of this video
```{literalinclude} ../demos/features/exports.reel.ts
:language: ts
```
:::

## In the studio

A reel's Share tab in the studio downloads its video (MP4) and captions (VTT, SRT) as they are, copies its folder's
path, and writes Markdown for the docs beside it: `reels/out/settings.md` holds the video with its captions and what is
said, timed, and links to the reel's files relative to itself. `flow-reel export <script> --md` writes the same file (`--json`: `format`, `path`).
"GIF for a pull request" makes `reels/out/settings.gif` the same way as `flow-reel export <script> --gif`: in the
composer image, by a run of its own that the tab links to. The tab says when the Markdown or the GIF is older than the
reel; make it again then.

A reel with chapter cards also shows its chapters as video sites read them, ready to paste in a description: `0:00`
first, with the intro's title (else "Intro"), then each chapter card where it plays, as `m:ss Title`.

"A poster" plays the reel: pause on a good moment and "Use this moment" saves that frame as a PNG at the video's size,
named after the script and the moment (`settings-0-05.png`), for a video's thumbnail or the docs.

## From the command line

`flow-reel export <script> --gif`, `--vertical` or `--square` is a run too, of one phase: it makes that file from the
reel in the composer image and writes it beside the reel. It takes its turn like a render, is limited by `limits.render`, and keeps its files for as
many runs as `keepRuns` says, apart from the composes and checks.

## See also

- [Embed a reel](../recipes/embed-a-reel.md).
- [CLI: `export`](../reference/cli.md#export).
