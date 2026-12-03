# Asking a person

Some steps only a person can do: a login with a second factor, a one-time code, a payment. `interrupt` holds the run there and asks for them in the studio. The reel shows none of it.

```{raw} html
<video controls preload="metadata" playsinline poster="../../_static/demos/features/interrupt.jpg" style="width:100%;border-radius:12px">
  <source src="https://cdn.codeonym.work/flow-reel/0/v0.8.0/interrupt.mp4" type="video/mp4">
  <track kind="captions" src="../../_static/demos/features/interrupt.vtt" srclang="en" label="English">
</video>
```

:::{dropdown} The script of this video
```{literalinclude} ../demos/features/interrupt.reel.ts
:language: ts
```
:::

## Use it

```ts
await interrupt("Sign in with your test account", { until: page.getByText("Welcome") });
const code = await interrupt("Type the code sent to your phone", { input: "secret" });
await page.getByLabel("Code").fill(code);
```

While it waits, anyone watching the run in the studio can use its app in the live picture, or press **Continue**.
It goes on when:

- someone presses Continue, or types the value it asks for, with `input: "text"` or `"secret"` (typed unseen). The
  value goes to the script and is never written, in the run's folder or anywhere else. Type it only into a password
  field or a [redacted](redact.md) one: anywhere else would show it, so the step fails.
- the `until` element appears.
- its `timeout` (in milliseconds) runs out, with `autoResolve: true`: then it returns `default`. Without
  `autoResolve`, the run stops. The timeout is `limits.held` by default, and `"never"` waits until someone comes. Once
  someone uses its app, it waits `limits.held` from then, and no longer goes on by itself.

`autoResolve` can't go with `until` or with `"never"`, and with `input` it needs a `default`: those are refused when the
script reaches them. A run started with `--unattended`, or with `FLOW_REEL_UNATTENDED=1` (for CI), has nobody to ask:
an `autoResolve` interrupt goes on at once, and any other fails its step with its message. In a check, the studio
shows the message and Continue, without the app's picture.

## See also

- [The studio](studio.md#step-through-a-run): holding a run by hand, and using its app in the live picture.
- [Redact](redact.md): what is typed into a redacted field is kept only as a mask.
- [Script API](../reference/script-api.md#interrupt): `interrupt`'s options.
