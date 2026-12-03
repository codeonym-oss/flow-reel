# Voices

The **voice** is the speech model that speaks a script's comments. flow-reel has one built-in local voice and seven
cloud voices. A workspace has none until you set one: without a voice, [a reel is silent](#no-voice), with captions.

```{raw} html
<video controls preload="metadata" playsinline poster="../../_static/demos/features/voices.jpg" style="width:100%;border-radius:12px">
  <source src="https://cdn.codeonym.work/flow-reel/0/v0.8.0/voices.mp4" type="video/mp4">
  <track kind="captions" src="../../_static/demos/features/voices.vtt" srclang="en" label="English">
</video>
```

:::{dropdown} The script of this video
```{literalinclude} ../demos/features/voices.reel.ts
:language: ts
```
:::

:::{tip}
**Prefer a cloud voice.** It speaks a whole script in seconds, sends four comments at a time, and needs only an
API key in your environment. The built-in local voice runs on your CPU: about a minute a comment on a laptop, with
more than 5 GiB of memory.
:::

| | Cloud voice | Built-in local voice |
|---|---|---|
| Speed | seconds for a whole script | about a minute a comment on a laptop CPU |
| Needs | an API key saved with `flow-reel key set`, and a network | more than 5 GiB of memory, about 2.5 free cores |
| Image | the composer, about 2.6 GB | the composer, and the voice server, about 4.4 GB |
| Models | any of the provider's | **Qwen3-TTS 0.6B only** |
| Cost | the provider's price, for new or changed comments only | free |
| Offline | no | yes |
| Same audio on every compose | through the [reel cache](#the-reel-cache) | yes, on the same CPU and image |

Every voice composes with the same composer image. The built-in local voice adds its own image, the
[voice server](#the-voice-server), pulled the first time a compose needs it.

## No voice

With no `voice.adapter` in `flow-reel.json` and no `--voice`, a compose speaks nothing. The reel has the same video,
sounds and captions, and no `audio/` folder. Each comment stays on screen long enough to read its caption: 15
characters a second, and at least 1.5 seconds. The compose says so first:

```text
no voice is set: the reel is silent, with captions. To give it one, set voice.adapter in flow-reel.json, …
```

`--speaker`, `--language`, `--model`, `--base-url` and `voice.key` need a voice: on their own, they're refused.

## Cloud voices

Pick one with `voice.adapter` in `flow-reel.json` (or `--voice`), save its key once, and compose as usual:

```json
{
  // ...
  "voice": { "adapter": "openai", "model": "gpt-4o-mini-tts", "speaker": "coral" }
}
```

```sh
npx flow-reel key set OPENAI_API_KEY      # asks for the key, without showing it
npx flow-reel compose reels/settings.reel.ts
```

| `voice.adapter` | Default model | Default speaker | Usual key |
|---|---|---|---|
| `openai` | `gpt-4o-mini-tts` | `coral` | `OPENAI_API_KEY` |
| `gemini` | `gemini-3.8-flash-tts` | `Kore` | `GEMINI_API_KEY` |
| `openrouter` | `google/gemini-3.8-flash-tts` | `Kore` | `OPENROUTER_API_KEY` |
| `together` | `canopylabs/orpheus-3b-0.1-ft` | `tara` | `TOGETHER_API_KEY` |
| `groq` | `canopylabs/orpheus-v1-english` | `troy` | `GROQ_API_KEY` |
| `elevenlabs` | `eleven_multilingual_v2` | `JBFqnCBsd6RMkjVDRZzb` (a voice ID) | `ELEVENLABS_API_KEY` |
| `openai-compatible` | none: set `model` | `alloy` | none: set `voice.key` if the server needs one |

Every setting can also be a flag:

```sh
npx flow-reel compose reels/settings.reel.ts --voice gemini --speaker Puck
npx flow-reel compose reels/settings.reel.ts --voice openai --model gpt-4o-mini-tts
```

**Model and speaker**
: Any value the provider accepts. flow-reel passes them on unchecked, since each provider's lists change, and a wrong
  one fails with the provider's own message. OpenRouter routes to many speech models (Gemini, ElevenLabs, Mistral,
  Deepgram and others) behind one key. Its current list, with each model's voices:
  `curl -s "https://openrouter.ai/api/v1/models?output_modalities=speech"`.

**Language**
: `auto` by default: the provider detects it from the text. Together AI and ElevenLabs also take an ISO 639-1 code
  (`"language": "fr"`). The others ignore it.

**Server**
: `baseUrl` points a voice at another endpoint: a proxy, a regional host, or any OpenAI-compatible server. From
  flow-reel itself calls the voice, outside the container, so `localhost` is your own computer.

**Retries**
: Rate limits (HTTP 429) and server errors are retried with backoff, honouring `Retry-After`. A rejected key fails
  at once and names the key to check.

**Repeatability**
: A cloud voice may not say a line the same way twice. The [reel cache](#the-reel-cache) keeps that from mattering:
  unchanged comments reuse their clips, so a recompose sends only new or changed comments, and you don't pay for the
  rest. The transcript records the voice as `<adapter>:<model>`.

Claude isn't a voice: Anthropic has no speech API.

### Keys

A cloud voice sends a key saved with [`flow-reel key set`](../reference/cli.md#key), in the system keychain or a file
only you can read. `flow-reel.json` names it, never holds it:

```json
"voice": { "adapter": "openai", "key": { "name": "OPENAI_API_KEY", "scope": "global" } }
```

- **Scope:** `global` is the key saved for every workspace on this computer (`key set --global`); `local` is this
  workspace's own (`key set` inside it). Two workspaces can send two values of `OPENAI_API_KEY`.
- **A known provider's voice with no `key`** sends its usual key, global: `OPENAI_API_KEY` for `openai`.
- **A key goes to one server.** It is saved with its server: the provider's, for its usual key, or the one `--server`
  names. A voice whose `baseUrl` points elsewhere is refused before the run starts, naming both, so a cloned project
  can't send your key to its own server.
- **The environment doesn't count:** an exported `OPENAI_API_KEY` is never read.

The run's own process reads the key when it voices, and keeps each answer in the run's folder; the composer turns them
into clips in a container that has no network and no key. A script never runs beside a key, and the key is never
written to the reel, the manifest, a settings file or a command line: a file with `apiKey` in it is refused.

## Self-hosted voices

Any speech server that implements OpenAI's `POST /audio/speech` works through `openai-compatible`: a self-hosted
Kokoro, or another local server. Set `baseUrl` to the server's API root (flow-reel appends `/audio/speech`) and
`model` to what the server expects:

```json
{
  "version": 1,
  "voice": { "adapter": "openai-compatible", "baseUrl": "http://localhost:8880/v1", "model": "kokoro", "speaker": "af_bella" }
}
```

The model and speaker names above are examples, so check your server's own docs for its names. flow-reel asks for
WAV audio. If the server needs a key, save it for that server and name it:

```sh
npx flow-reel key set KOKORO_KEY --server http://localhost:8880
```

```json
"voice": { "adapter": "openai-compatible", "baseUrl": "http://localhost:8880/v1", "model": "kokoro", "key": { "name": "KOKORO_KEY", "scope": "local" } }
```

## The built-in local voice

:::{note}
**Qwen3-TTS 0.6B CustomVoice is the only built-in local voice today** (`qwen3-tts-0.6b`). It's the default when
no voice is set. For any other model running on your own machine, use a [self-hosted voice](#self-hosted-voices).
:::

It runs in the [voice server](#the-voice-server), on the CPU, through the official Python runtime. Its model and
tokenizer are pinned and downloaded when the image is built, so it works offline without a key.

| Setting | Values | Default |
|---|---|---|
| `speaker` | `Aiden`, `Dylan`, `Eric`, `Ono_Anna`, `Ryan`, `Serena`, `Sohee`, `Uncle_Fu`, `Vivian` | `Ryan` |
| `language` | `chinese`, `english`, `french`, `german`, `italian`, `japanese`, `korean`, `portuguese`, `russian`, `spanish` | `english` |

```sh
npx flow-reel compose reels/settings.reel.ts --speaker Serena --language english
```

What to expect:

- Speech is generated after capture finishes, one comment at a time, using four CPU threads and more than 5 GiB of
  memory, which the server holds until it stops.
- On the tested Ryzen 5 3500U, one process generated three short clips (6.4 s of speech) in 147 s, at about 5.4 GiB
  peak memory. Runtime varies with load.
- A comment times out after 15 minutes, and a step fails rather than return truncated speech.
- Each clip resets seed 0 with pinned settings, so the same comment gives the same clip on the same CPU, as 0.7's
  image did. Byte equality across hardware or architectures isn't guaranteed.
- Speakers differ in how natural they sound in each language. Before a long reel, compose a one-comment script with
  two speakers and listen to both.

### The voice server

The local voice is a server in its own image, `ghcr.io/codeonym-oss/flow-reel-voice:<version>`. It loads its model once
and answers OpenAI's speech API on `127.0.0.1`, at a port Docker or Podman picks. A compose that needs it starts it,
and waits about half a minute for the model the first time; the next composes start speaking at once. It stops by
itself after 30 minutes without a request, and gives its memory back.

```sh
npx flow-reel voice status   # whether it runs, and where
npx flow-reel voice start    # start it before composing
npx flow-reel voice stop     # stop it now
```

A server of another flow-reel version is stopped and replaced.

## The reel cache

The reel already on disk is the voice's cache. A comment with the same text (whitespace normalized) and the same
voice settings (adapter, model, speaker, language) reuses the previous reel's clip, as long as the clip still matches
the hash in its transcript. Every other comment is spoken again.

- Recomposing an unchanged script speaks nothing, and gives the same audio and transcript.
- The compose says how many comments it voiced and how many it reused.
- Changing the provider, model, speaker or language speaks everything again.
- Deleting the reel deletes its cache.

Pick a voice once per project, in `flow-reel.json`, and keep it.

## See also

- [Workspaces and settings](configuration.md): where a voice is set, and which setting wins.
- [CLI: `key`](../reference/cli.md#key): saving a key unseen.
