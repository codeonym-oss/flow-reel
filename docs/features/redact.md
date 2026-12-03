# Redact

`redact` covers what a reel mustn't show, such as an email, a balance or a key the app displays. The cover is drawn in the page itself, so no frame, still or live picture holds what is under it.

```{raw} html
<video controls preload="metadata" playsinline poster="../../_static/demos/features/redact.jpg" style="width:100%;border-radius:12px">
  <source src="https://cdn.codeonym.work/flow-reel/0/v0.8.0/redact.mp4" type="video/mp4">
  <track kind="captions" src="../../_static/demos/features/redact.vtt" srclang="en" label="English">
</video>
```

:::{dropdown} The script of this video
```{literalinclude} ../demos/features/redact.reel.ts
:language: ts
```
:::

## Use it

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

## See also

- [Asking a person](asking-a-person.md): a value typed by a person goes only to the script.
- [Script API](../reference/script-api.md#chained-on-a-locator): `redact`'s options.
