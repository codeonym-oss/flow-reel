# Music

A track of your own plays under the whole reel: looped or cut to its length, faded in and out, and lowered while a comment is spoken.

```{raw} html
<video controls preload="metadata" playsinline poster="../../_static/demos/features/music.jpg" style="width:100%;border-radius:12px">
  <source src="https://cdn.codeonym.work/flow-reel/0/v0.8.0/music.mp4" type="video/mp4">
  <track kind="captions" src="../../_static/demos/features/music.vtt" srclang="en" label="English">
</video>
```

:::{dropdown} The script of this video
```{literalinclude} ../demos/features/music.reel.ts
:language: ts
```
:::

## Use it

```ts
export default script({ url: "http://localhost:4173", music: "sounds/theme.mp3" }, async ({ page, comment }) => {
  comment("Saved views keep a filter.");
});
// Quieter: script({ url: "http://localhost:4173", music: { file: "sounds/theme.mp3", volume: 0.6 } }, …)
```

- Any MP3, M4A, AAC, Ogg, Opus, FLAC or WAV file in the scripts folder, relative to the script. Bring a track you may
  use; flow-reel ships none.
- It plays under the whole reel, cards included: looped (each loop fades through its seam) or cut to the reel's length,
  faded in over 1 s and out over 2 s.
- Its level is 20 dB under the voice, `volume` times that (1 by default), and it goes 12 dB lower while a comment is
  spoken.
- The reel's manifest names the file with its hash; a changed track makes a different reel. `--no-sound` mutes it.

## See also

- [Sounds](sounds.md): how sounds and music are mixed with the voice.
