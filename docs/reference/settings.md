# flow-reel.json

The file at a workspace's root, written by `flow-reel init`. A workspace has one. Unknown keys and names fail before the
composer starts.

```json
{
  "version": 2,
  "workspace": { "id": "k3v9q2m7x5ta", "slug": "shop", "title": "Shop", "description": "The shop's web app" },
  "scripts": "reels",
  "output": "reels/out",
  "integration": "playwright",
  "voice": {
    "adapter": "openai",
    "model": "gpt-4o-mini-tts",
    "speaker": "coral",
    "language": "auto",
    "baseUrl": "https://api.openai.com/v1",
    "key": { "name": "OPENAI_API_KEY", "scope": "global" }
  },
  "brand": {
    "theme": "paper",
    "accent": "#D6336C",
    "logo": "brand/logo.svg",
    "fonts": { "heading": "brand/Display.woff2", "body": "brand/Text.woff2" },
    "enter": "fade",
    "exit": "fade"
  },
  "limits": { "record": 60, "voice": 60, "render": 120, "held": 15, "away": 5 },
  "keepRuns": 5,
  "checks": { "every": "night", "at": "02:00" }
}
```

| Key | Values | Default |
|---|---|---|
| `version` | `2` | required |
| `workspace.id` | what `init` wrote: it never changes | required |
| `workspace.slug` | lowercase words joined by hyphens | required |
| `workspace.title` | text | required |
| `workspace.description` | text | none |
| `scripts` | the scripts folder, relative to the file | required |
| `output` | where reels go, relative to the file | required |
| `integration` | `playwright` | `playwright` |
| `voice.adapter` | `qwen3-tts-0.6b`, `openai`, `gemini`, `openrouter`, `together`, `groq`, `elevenlabs`, `openai-compatible` | `qwen3-tts-0.6b` |
| `voice.speaker` | local: `Aiden`, `Dylan`, `Eric`, `Ono_Anna`, `Ryan`, `Serena`, `Sohee`, `Uncle_Fu`, `Vivian`. Cloud: any of the provider's. | `Ryan`, or the provider's |
| `voice.language` | local: `chinese`, `english`, `french`, `german`, `italian`, `japanese`, `korean`, `portuguese`, `russian`, `spanish`. Cloud: `auto` or ISO 639-1. | `english`, or `auto` |
| `voice.model` | cloud: any of the provider's | the provider's |
| `voice.baseUrl` | cloud: an API root | the provider's |
| `voice.key.name` | cloud: a [saved key](../guide/voices.md#keys)'s name: capitals, digits and underscores | the provider's usual key |
| `voice.key.scope` | `global` or `local`: never left out | `global` |
| `brand.theme` | `ink`, `paper`, `ocean`, `ember` | `ink` |
| `brand.accent` | `#rrggbb` | the theme's |
| `brand.logo` | an SVG, PNG, JPEG or WebP path | none |
| `brand.fonts.heading`, `brand.fonts.body` | a WOFF2, WOFF, TTF or OTF path | Inter Tight, Inter |
| `brand.enter`, `brand.exit` | `fade`, `slide`, `wipe`, `zoom`, `blur`, `iris`, `cut` | `fade` |
| `limits.record`, `limits.voice`, `limits.render` | minutes, at most 1440 | 60, 60, 120 |
| `limits.held`, `limits.away` | minutes, at most 1440: how long a [held run](../guide/runs.md#hold-a-run) waits for a person, and once its tab is closed | 15, 5 |
| `keepRuns` | how many finished runs of each script keep their [heavy files](../guide/runs.md#the-history) | 5 |
| `checks.every` | `night`, `week` (Mondays) or `never`: when the studio [checks the reels](../guide/runs.md#check-a-script-against-the-app) while it runs; it clicks and types in the app for real | `never` |
| `checks.at` | `HH:MM`, this computer's time | `02:00` |

- A file with `apiKey` in it is refused: save the key with `flow-reel key set` and name it in `voice.key`.
- Brand paths are relative to the scripts folder, and inside it.
- `compose --save-config` rewrites the integration and the voice.

The cloud voices' defaults are in [Voices](../guide/voices.md#cloud-voices).
