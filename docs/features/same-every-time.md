# The same on every compose

A reel is built from code, so composing it again gives a matching reel. The composer fixes what would change between two composes, and a script can fix the page's date.

```{raw} html
<video controls preload="metadata" playsinline poster="../../_static/demos/features/fixed-date.jpg" style="width:100%;border-radius:12px">
  <source src="https://cdn.codeonym.work/flow-reel/0/v0.8.0/fixed-date.mp4" type="video/mp4">
  <track kind="captions" src="../../_static/demos/features/fixed-date.vtt" srclang="en" label="English">
</video>
```

:::{dropdown} The script of this video
```{literalinclude} ../demos/features/fixed-date.reel.ts
:language: ts
```
:::

The composer fixes the viewport, the device scale, `prefers-reduced-motion` and `Math.random`'s seed. Two composes of
one script have the same steps, each starting within ±150 ms.

The page's clock is the computer's, so logins, one-time codes and payments work. When the app shows dates and a reel
must show the same ones on every compose, give the script a `date`: the page starts at that date and its clock runs
on from there.

The browser is fresh on every compose, with no cookies, storage or login. Your app's server isn't fixed, though: reset
data a previous run created before composing again.

## See also

- [Verify and compare](verify-and-compare.md): `compare` proves two reels match.
- [Voices](voices.md#the-reel-cache): unchanged comments reuse their speech.
