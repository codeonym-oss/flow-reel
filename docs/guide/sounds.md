# Sounds

Clicks and per-character typing taps sound by themselves. To mark a meaningful moment, play one of the `Sounds`
constants, chained on the element whose action it belongs to, or standalone from the script's context:

```ts
import { script, Sounds } from "flow-reel";

export default script({ url: "http://localhost:4173" }, async ({ page, sound }) => {
  await page.getByRole("button", { name: "Delete" }).sound(Sounds.navigation.OPEN).click();
  await page.getByText("Deleted").waitFor();
  sound(Sounds.feedback.SUCCESS);
});
```

| Group | Sounds |
|---|---|
| `Sounds.feedback` | `SUCCESS`, `ERROR`, `NOTIFICATION` |
| `Sounds.navigation` | `OPEN`, `CLOSE`, `BACK` |
| `Sounds.controls` | `TOGGLE`, `SELECT` |

## When a sound plays

- **Chained**, `locator.sound(…)` plays when that element's action is logged (for a click, with the click). A sound
  within ±150 ms of a click replaces the click's own sound. The ripple and the logged click stay.
- **Standalone**, `sound(…)` plays now and returns at once. It adds no pause, does nothing in the browser, and doesn't
  check whether anything succeeded. **Call it after the state it describes**, never before the wait.
- A sound is named only by a `Sounds` constant. A bare string is a type error, and an unknown name fails at run time.
- There are no other sounds. Music is the script's option, below.

## Music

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

## Mute

```sh
npx flow-reel compose reels/settings.reel.ts --no-sound
```

`--no-sound` mutes every sound and the music, keeps the sounds in the event log, with the comments, captions and visuals unchanged.

## How they're mixed

- Sounds never add frames, change speech holds or lengthen the video. Tails that reach the end of the video fade out
  and are trimmed.
- Sounds sit beneath speech, and duck another 6 dB under each speech clip (30 ms lead-in, 250 ms recovery).
- The final mix is normalized to -16 LUFS with a -1.5 dBTP peak ceiling, and encoded as 48 kHz stereo AAC at 192
  kb/s. A sharp sound that stands far above quiet speech is limited to that ceiling, so the speech still reaches -16
  LUFS. When that turns the loudest moments down by more than 3 dB, compose says so: listen to the reel, and make
  the sound quieter or the speech fuller if it no longer comes through.
- The palette is short, related DAEDAL CC0 UI sounds, bundled in the package and image, and they work offline. See
  [asset sources and licences](https://github.com/codeonym-oss/flow-reel/blob/main/docker/sfx/README.md).
