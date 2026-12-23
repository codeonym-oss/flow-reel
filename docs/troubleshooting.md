# Troubleshooting

Find the cause before composing again. A compose takes minutes, and replaying a script that changes data can make
things worse. A failed run leaves the previous reel untouched. `npx flow-reel logs <script>` prints what its script,
browser and renderer printed, and `npx flow-reel runs` says what can be done with it.

## Setup

**"needs Docker or Podman" or "installed but not responding"**
: No container engine, or its daemon is stopped. Install or start Docker or Podman.

**The first compose stalls on a pull**
: The composer image is about 2.6 GB, and the built-in local voice's server 4.4 GB more. That's expected once for
  each. `docker pull ghcr.io/codeonym-oss/flow-reel:<version>` shows progress (`flow-reel-voice:<version>` for the local
  voice).

**"no voice is set: the reel is silent, with captions"**
: The workspace has no voice. Set `voice.adapter` in `flow-reel.json`, or pass `--voice`. See [Voices](features/voices.md).

**"--speaker needs a voice"** (or another voice setting)
: A speaker, language, model, key variable or endpoint was given with no voice to take it. Set `voice.adapter` too.

**"the voice server stopped: …" or "the voice server didn't load its model"**
: The local voice's server couldn't load its model: it needs more than 5 GiB of memory. Its own words follow the
  colon. `flow-reel voice start` tries again and shows them; `flow-reel voice stop` removes a stuck one.

**`net::ERR_CONNECTION_REFUSED` at `url`**
: The app isn't running, or it listens on another port. On Linux the container shares the host's network, so
  `localhost` works. On macOS and Windows it's mapped to `host.docker.internal`.

**"The machine is too busy": the compose stops after capture**
: Capture needs about 2.5 free CPU cores. On a busy machine it stops rather than save a video with wrong timing.
  Close heavy apps (builds, other containers) and compose again.

**"isn't in a workspace: run `flow-reel init`"**
: The project has no `flow-reel.json` at its root. See [Configure the composer](features/configuration.md).

**"is from before flow-reel 0.8"**
: The folder has a 0.7 `flow-reel.json`. `flow-reel init` takes it over. See [Migration](migration.md).

**`"shop" is already the name of …`**
: Two workspaces on this computer have the same slug. Give this one another name here: `flow-reel init --alias shop-2`.

## Runs

**"waiting for shop/11 before recording"**
: Another run is recording, rendering or using the local voice. They take turns. `flow-reel cancel shop/11` ends it.

**"stopped: its process ended"**
: The run's process was killed, or the computer went off. `flow-reel resume` goes on with what it had.

**"can't go on (recording lost)"**
: The recording wasn't finished, or a file of it changed. Nothing records again by itself: check what the script
  changed in the app, then compose again.

**"took longer than its limit"**
: A phase hung, or the limit is too short for it. The log says where it was. Change `limits` in `flow-reel.json`.

## Voices

**Composing is slow**
: On Linux, the composer draws on the computer's GPU when Docker or Podman can reach `/dev/dri`; the render's log says
  `drawing on` and the GPU's name, or `the CPU: no GPU was found`. Docker Desktop has no GPU to give, and an NVIDIA
  card needs a Mesa driver. Without a GPU everything works, more slowly.

**A native `<select>`'s list doesn't show in the reel**
: The browser draws an open `<select>`'s list outside the page, so it isn't recorded; the chosen value is. Lists the
  app draws itself show as usual.

**Speech is slow, or the machine struggles**
: The built-in local voice runs on the CPU and needs more than 5 GiB of memory, about a minute a comment. Its
  server keeps that memory until 30 minutes after its last comment; `flow-reel voice stop` gives it back at once.
  Recomposing reuses unchanged comments. Switch to a [cloud voice](features/voices.md#cloud-voices) to make it fast.

**"voice openai needs the global key OPENAI_API_KEY: save it with `flow-reel key set OPENAI_API_KEY --global`"**
: No key of that name and scope is saved. Run the command it names; it asks for the key without showing it. An
  exported `OPENAI_API_KEY` doesn't count.

**"voice openai would send OPENAI_API_KEY to …, but that key is saved for … only"**
: The voice's `baseUrl` points at another server than the one the key was saved for. If you trust that server, save a
  key for it (`flow-reel key set <NAME> --server <url>`) and name it in `voice.key`; otherwise fix `baseUrl`. A cloned
  project can't send your key elsewhere this way.

**"… can be read by others: run `chmod 600 …`"**
: The credentials file, where keys go without a keychain, lost its protection. Run the command it names.

**A cloud voice rejects the key**
: It fails at once and names the key to check. Save it again with `flow-reel key set`, and check its access to speech
  models.

**A cloud voice fails with the provider's message about a model or voice**
: flow-reel passes `model` and `speaker` on unchecked. Use names from the provider's current list.

**"unknown speaker" or "unknown language"**
: A name the built-in local voice doesn't have. See [the built-in local voice](features/voices.md#the-built-in-local-voice).

**"voice.apiKey: keys don't go in a settings file"**
: A key in the file is refused. Save it with `flow-reel key set`, and name it in `voice.key`.

## Scripts

**The page shows a login**
: The composer's browser is fresh, with no cookies or storage. Sign in within the script with a test account, or use
  a mode of the app that doesn't need one.

**A locator times out**
: The label changed, the element isn't there yet, or something covers it. Wait for the state that comes before it,
  or close the overlay with a real action. Don't add sleeps.

**A warning "`press()` runs without cursor motion"**
: `press`, `evaluate`, `dispatchEvent` and frame actions don't move the pointer. Use a pointer action (`click`,
  `fill`) where the viewer should see it.

**"the page was still loading after 10 s; going on"**
: The app keeps loading something that isn't a poll or a prefetch, or a request hangs. It's harmless and the step continues, but make sure the script waits
  for its real result.

**A wait inside `speedUp` or `skip` times out after 30 s**
: That's Playwright's default timeout. Give the wait a longer one: `waitFor({ timeout: 120_000 })`.

**"comment() can't be used inside skip()" (or `speedUp`)**
: A comment, a card, an overlay, a nested word or, in `skip`, an effect is inside the callback. Move it before or
  after. Only the wait goes inside.

**"showFrame() was replaced by card.image()"**
: A 0.4 script on 0.5. See [Migration](migration.md).

**A card's image or a custom card's file "doesn't exist" or is "outside the scripts folder"**
: Paths are relative to the script, and the composer sees only the scripts folder. Move the file into it.

## The picture

**A success sound plays before the success**
: The sound is placed before the wait. Move it after `await …waitFor()`.

**A zoom cuts off the target**
: Bounds are taken before the action, so a target that moved or grew afterwards is cut off. Wait for the layout to
  settle first, or frame a larger container with `zoomIn`.

**The picture looks soft**
: A `zoomIn` scale above 4/3 enlarges past the recording's resolution. Lower it.

## Reels

**The second compose differs from the first**
: The app's data changed between runs (a duplicate item, for example), or the UI depends on time. The page's clock
  is fixed, but your server isn't. Reset the data before composing.

**`flow-reel verify` fails**
: A file in the reel was edited or added. Compose again rather than patch the manifest, and keep notes and stills
  outside the reel.
