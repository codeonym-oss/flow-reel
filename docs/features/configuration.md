# Workspaces and settings

The composer's **settings** are the integration that runs the script, the voice that speaks its comments, and the
brand that cards and overlays follow. They come from four places, and the first one that sets a value wins:

```{raw} html
<video controls preload="metadata" playsinline poster="../../_static/demos/features/configuration.jpg" style="width:100%;border-radius:12px">
  <source src="https://cdn.codeonym.work/flow-reel/0/v0.8.0/configuration.mp4" type="video/mp4">
  <track kind="captions" src="../../_static/demos/features/configuration.vtt" srclang="en" label="English">
</video>
```

:::{dropdown} The script of this video
```{literalinclude} ../demos/features/configuration.reel.ts
:language: ts
```
:::

1. **flags** on `flow-reel compose`;
2. **`flow-reel.json`** at the workspace's root;
3. **the [global configuration](#the-global-configuration)**, for every workspace on this computer;
4. **the defaults.**

```json
{
  "version": 2,
  "workspace": { "id": "k3v9q2m7x5ta", "slug": "shop", "title": "Shop" },
  "scripts": "reels",
  "output": "reels/out",
  "integration": "playwright",
  "voice": { "adapter": "gemini", "speaker": "Kore", "key": { "name": "GEMINI_API_KEY", "scope": "global" } },
  "brand": { "theme": "ocean", "logo": "brand/logo.svg" }
}
```

```sh
npx flow-reel compose reels/settings.reel.ts --speaker Puck     # overrides the file's speaker for this compose
```

| Flag | File | Values | Default |
|---|---|---|---|
| `--integration` | `integration` | `playwright` | `playwright` |
| `--voice` | `voice.adapter` | `qwen3-tts-0.6b`, or a [cloud voice](voices.md#cloud-voices) | none: [a silent reel](voices.md#no-voice) |
| `--speaker` | `voice.speaker` | local: see [Voices](voices.md#the-built-in-local-voice). Cloud: any of the provider's. | `Ryan`, or the provider's |
| `--language` | `voice.language` | local: a language name. Cloud: `auto` or an ISO 639-1 code. | `english`, or `auto` |
| `--model` | `voice.model` | cloud only: any of the provider's models | the provider's |
| `--base-url` | `voice.baseUrl` | cloud only: the provider's endpoint, a proxy, or an OpenAI-compatible server | the provider's |
| | `voice.key` | cloud only: `{ "name", "scope" }` of a [saved key](voices.md#keys) | the provider's usual key, global |
| | `brand` | see [Brand](brand.md) | none |

- An unknown name fails before the composer starts, listing the known ones.
- When `--voice` picks a different voice from the file's, the file's speaker and language are ignored.

## The workspace's file

`npx flow-reel init` writes `flow-reel.json` at the project's root, with the workspace's id, name, scripts folder and
output folder. **Commit it with the scripts**: everyone sharing them then uses the same settings, and their checkouts
are the same workspace.

A compose changes it only with `--save-config`, and only when it succeeds. That keeps everything but the integration and
the voice.

```sh
npx flow-reel compose reels/settings.reel.ts --voice openai --save-config   # switch the workspace to OpenAI for good
```

Every key is in [flow-reel.json](../reference/settings.md).

## The global configuration

`config.json` in flow-reel's [data folder](runs.md#where-runs-are) sets the defaults of every workspace on this
computer: `integration`, `voice`, `limits` and `keepRuns`. The brand stays in each workspace, since its files are the
workspace's. `flow-reel config` writes it:

```sh
npx flow-reel config set voice '{"adapter":"openai","speaker":"nova"}' --global
npx flow-reel config list      # in a workspace: each value, and whether it is local, global or a default
```

- **A voice entry is taken whole** from the nearest level that has one: a workspace with its own `voice` uses none of
  the global one's speaker, model or endpoint.
- `limits` are taken one phase at a time; `integration` and `keepRuns` from the nearest level.
- The environment sets no setting.

## Credentials

The built-in local voice needs none. A cloud voice sends a key saved with `flow-reel key set`, which `voice.key` names;
`flow-reel.json` never holds the key, and a file with `apiKey` in it is refused. The environment's variables are never
read. See [Keys](voices.md#keys).

## See also

- [flow-reel.json](../reference/settings.md): every key.
- [Voices](voices.md).
- [The studio](studio.md#workspaces): adding a workspace from the browser.
