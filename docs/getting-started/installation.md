# Installation

```sh
npm install --save-dev flow-reel
```

flow-reel has two parts with the same version:

- **The npm package:** the `flow-reel` command and the script words you import (`script`, `Sounds`). It runs on your
  machine.
- **The composer:** the container image that replays the script, records it and renders the video. `flow-reel compose`
  pulls it the first time, and the voice server too for the local voice. If it can't be pulled, it is built locally once, which takes a few
  minutes.

| Voice | Composer image | Size on disk |
|---|---|---|
| Every compose | `ghcr.io/codeonym-oss/flow-reel:<version>` | about 2.6 GB |
| The [built-in local voice](../features/voices.md#the-built-in-local-voice) | `ghcr.io/codeonym-oss/flow-reel-voice:<version>`, the [voice server](../features/voices.md#the-voice-server) | about 4.4 GB |

## Requirements

| | Needed |
|---|---|
| Node.js | 22.18 or later. Scripts are TypeScript, run with Node's type stripping. |
| Container engine | Docker or Podman. |
| CPU | About 2.5 free cores while recording. On an overloaded machine the compose stops with an error rather than save a video whose timing is off. |
| Disk | About 2.6 GB for the composer image, and 4.4 GB more for the built-in local voice's server, whose image build downloads about 2.5 GB of model weights. |
| Memory | Only for the built-in local voice: more than 5 GiB, held by its server until 30 minutes after its last comment, on top of your app and OS. A cloud voice needs none of it. |
| Network | Only for a cloud voice, or to pull the image. The local voice runs offline. |

## Platforms

| Platform | Status |
|---|---|
| Linux, amd64 and arm64 (Docker or Podman) | Tested in CI. The container uses the host's network, so `localhost` in a script is your machine. |
| macOS and Windows (Docker Desktop) | Works through Docker Desktop's Linux runtime. `localhost` in a script is mapped to `host.docker.internal`. Not yet tested in CI. |

## Pull the image ahead of time

The first compose waits for the image. To pull it ahead of time and see its progress, with a cloud voice:

```sh
docker pull ghcr.io/codeonym-oss/flow-reel:$(node -p "require('./node_modules/flow-reel/package.json').version")
```

For the built-in local voice, pull `ghcr.io/codeonym-oss/flow-reel-voice` at the same version too.

## Choose a voice now

A cloud voice is the recommended start: it needs only an API key, saved once.

```sh
npx flow-reel key set OPENAI_API_KEY   # or GEMINI_API_KEY, ELEVENLABS_API_KEY, ... (see Voices); asks for the key
```

The key goes in the system keychain, or a file only you can read where there is none, and only to its provider's server.
flow-reel calls the voice itself, outside the container, so a script never runs beside the key, and it never writes the
key to a file or a command line. See [Voices](../features/voices.md) for every provider and the built-in local voice.

## Agent plugin (optional)

To have Claude Code or Codex make reels for you, also install the plugin. See
[Make reels with Claude](../tutorials/with-claude.md).

Next: [Quickstart](quickstart.md).
