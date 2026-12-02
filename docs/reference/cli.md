# CLI

```text
flow-reel init [folder] [--title <title>] [--description <text>] [--slug <name>] [--scripts <folder>] [--output <folder>]
flow-reel init [folder] --alias <name>
flow-reel compose <script.reel.ts> [--detach] [--out <dir>] [--no-sound] [--integration <name>] [--voice <name>]
                                   [--speaker <name>] [--language <name>] [--model <id>] [--base-url <url>]
                                   [--save-config]
flow-reel check <script.reel.ts> [--detach] [--integration <name>]
flow-reel runs [--all]
flow-reel watch <run or script>
flow-reel wait <run or script>
flow-reel logs <run or script>
flow-reel cancel <run or script>
flow-reel resume <run or script> [--detach]
flow-reel clean [--all] [--yes]
flow-reel studio [--port <n>] [--no-open]
flow-reel config list|get|set|unset [<key>] [<value>] [--global|--local]
flow-reel key set|remove|list [<NAME>] [--global|--local] [--server <url>] [--stdin]
flow-reel verify <reel>
flow-reel compare <a.reel> <b.reel>
```

Run it with `npx flow-reel …` from a project that has flow-reel installed. Every command also takes `--json`, and then
prints JSON lines on its output.

## Exit codes

| Exit | |
|---|---|
| 0 | done |
| 1 | failed |
| 2 | wrong arguments, or not a reel |
| 3 | the run stopped: its process ended before it did |
| 4 | the run was cancelled |

`compose`, `resume`, `watch` and `wait` exit as their run ends. `--detach` exits 0 once the run has started.

## `init`

Makes a project a workspace: writes `flow-reel.json` and the scripts folder. In a terminal it asks for what the flags
leave out; elsewhere `--title` is needed. It takes over the settings of a 0.7 `flow-reel.json`
([Migration](../migration.md)).

| Flag | Does |
|---|---|
| `--title <title>` | The workspace's title. |
| `--description <text>` | What it is. |
| `--slug <name>` | Its name in commands, `shop` in `shop/12`. Made from the title by default. Unique on a computer. |
| `--scripts <folder>` | The scripts folder, `reels` by default. |
| `--output <folder>` | Where reels go, `<scripts>/out` by default. |
| `--alias <name>` | Another name for an existing workspace on this computer, when its slug is taken. |

## `compose`

Composes a script into a reel, as a [run](../guide/runs.md), in the composer image for the package's version and the
voice (see [Installation](../getting-started/installation.md)). It pulls the image the first time, or builds it locally
if it can't be pulled.

| Flag | Does |
|---|---|
| `--detach` | Starts the run and returns. |
| `--out <dir>` | Writes `<dir>/<name>.reel/` instead of into the output folder. |
| `--no-sound` | Mutes every sound. They stay in the event log. |
| `--integration <name>` | The E2E tool that runs the script: `playwright`. |
| `--voice <name>` | `qwen3-tts-0.6b`, `openai`, `gemini`, `openrouter`, `together`, `groq`, `elevenlabs`, `openai-compatible`. |
| `--speaker <name>` | The voice's speaker. |
| `--language <name>` | The voice's language. |
| `--model <id>` | A cloud voice's model. |
| `--base-url <url>` | A cloud voice's server. |
| `--save-config` | Writes this compose's integration and voice to `flow-reel.json`, if it succeeds. Not with `--detach`. |

Each flag can be given once. Flags win over `flow-reel.json`, and the file wins over the defaults
([Configure the composer](../guide/configuration.md)).

```sh
npx flow-reel compose reels/settings.reel.ts
npx flow-reel compose reels/settings.reel.ts --out /tmp/reels
npx flow-reel compose reels/settings.reel.ts --voice openai --speaker nova --detach
npx flow-reel compose reels/settings.reel.ts --voice openai-compatible --base-url http://localhost:8880/v1 --model kokoro
npx flow-reel compose reels/settings.reel.ts --speaker Serena --language english --save-config
```

## `check`

Checks a script against the app: a [run](../guide/runs.md#check-a-script-against-the-app) that replays its steps in the
app, in the composer image, with no capture, no voice and no video. It writes no reel and needs no voice key. It ends
done when every step worked, and failed at the first step that didn't.

| Flag | Does |
|---|---|
| `--detach` | Starts the check and returns. |
| `--integration <name>` | The E2E tool that runs the script: `playwright`. |

```sh
npx flow-reel check reels/settings.reel.ts
```

## `runs`, `watch`, `wait`, `logs`, `cancel`, `resume`, `clean`

See [Runs](../guide/runs.md). A run is named by its script (`settings`), its number (`12`) or its id (`shop/12`).

| Command | Does | JSON lines |
|---|---|---|
| `runs` | Lists the workspace's runs, newest first. `--all`: every workspace's. | one per run: `run`, `script`, `startedAt`, `state`, what can be done, `files` |
| `watch` | Shows a run until it ends. | its journal's entries |
| `wait` | Waits until a run ends. | `run`, `state`, `why` |
| `logs` | Prints what its script, browser and renderer printed. | `run`, `line` |
| `cancel` | Ends a run. | `run`, `state` |
| `resume` | Lets a run that stopped or failed go on, without recording again. | its journal's entries |
| `clean` | Removes finished runs' heavy files, after asking. `--yes` doesn't ask. | `run`, `bytes`, `removed` |

## `studio`

Opens the studio in the browser, to watch runs and replay reels, and stays in the terminal. Ctrl+C stops the studio;
runs go on.

- **Address:** `http://127.0.0.1:4777/`, or `--port` for another port. A port in use is an error: the studio never
  moves to another one by itself.
- **Key:** the address it prints and opens carries a key, good until the studio stops. The browser keeps it as a cookie,
  and the studio refuses every request without it, from another site, or for another host name.
- `--no-open` prints the address without opening a browser. `--json` prints `{"url": …}`.

The sidebar holds the **workspace switcher**, the pages, Settings, whether the studio still answers, and the light or
dark theme; on a phone the pages are in a bar at the bottom. The switcher lists every workspace on this computer.
**Add a workspace** takes a project's full path (`~/` works) or **Browse** to pick its folder, and offers to make its
`flow-reel.json` as `init` does. A pill at the top shows the run going on, and how many wait their turn.

**Home** lists what needs you, each with the one action that answers it: a held run, a run that stopped or failed, a
reel whose app changed or whose script changed since it was made, and runs whose files `clean` would remove, after
showing how much. Below it are the reels made lately, how the reels are doing over 14 days, what happened (runs
started in a terminal or by an agent appear within 2 seconds) and the last checks.

**Reels** shows each workspace's reels as cards with a still, their length and their state: current, changed, failed or
not checked lately. Picking several recomposes them together. **New script** makes `<name>.reel.ts` in the scripts
folder from a starter that opens the app's address and says one comment; it never replaces a script. A script can also
be opened by its full path, and **Check all now** checks every reel against its app.

**A reel's page** has the reel's state and facts, **Check against the app** and **Recompose**, and six tabs:

- **Watch** plays the reel with its captions beside its transcript, with its length, size and steps. Clicking a line or
  the score plays from there. Space or `K` plays and pauses, the arrows move 5 seconds, `L` loops the step being
  played, `C` turns captions on or off and `F` fills the screen; the speed goes from 0.5× to 2×. Under it are the
  sound's level every half second, in dBFS, and the **score**: one line per kind, a picture of each step, the steps,
  comments, sounds, effects and cards, on the reel's clock. **Fold** joins steps without a comment; `[` and `]` zoom,
  `0` fits and `F` folds.
- **Notes** keeps notes at moments of the reel, marked on its timeline, and copies the open ones as one request for your
  agent.
- **Script** opens the script in an editor, with the lines changed since the reel marked; **Save** (or Ctrl+S) writes
  it. While you type, it completes flow-reel's and Playwright's words with their docs, shows a word's docs when the
  pointer rests on it, shows the call the caret is in, closes brackets and quotes, and underlines what TypeScript finds
  wrong; nothing it needs comes from the network. A save never overwrites a change made elsewhere: the save is refused,
  and the editor offers to load the file or copy your text. **Run again on save** starts a run each time the file is
  saved with a change; a save while a run is going waits for it. It stays on until it is turned off or the studio stops.
- **Share** downloads the video and its captions, writes the Markdown export, makes the GIF and the vertical and square
  reels in the composer image, copies the chapters, and saves a poster from the frame shown.
- **Versions** compares a version with the one before it: the steps added, removed or changed, the length and the
  voice, and both reels side by side.
- **Files** lists the reel's files with their sizes, checked against its manifest.

**Runs** shows the run going on, the runs waiting their turn, every run in a table filtered by how it ended, and trends:
today's turns at heavy work and where a run's time goes.

**A run's page** watches one run as it goes, wherever it was started: its phases, its steps with how long each took, its
log, its journal and why it failed. While it records, the stage shows the app live, with the target of each click and
typing outlined, and **Full screen**; the picture is grabbed only while someone watches. The score writes its steps as
the script records. **Hold** stops the run at its next gate, and the bar of a held run says where, who holds it and
until when, with **Step** and **Release** ([Hold a run](../guide/runs.md#hold-a-run)). **Cancel run** (after asking),
**Resume** and **Run again** do what `cancel`, `resume --detach` and `compose --detach` do. Closing the page or the
studio doesn't stop the run.

**Settings** shows what `config` and `key` do, grouped by what they change: the voice, keys, runs (browser automation,
time limits, history), cards and brand, and checks, with every value in **All values**. Each setting shows the level it
comes from (workspace, global or default), with a reset. Changes wait in their card until **Save changes** or
**Discard**, saved to this workspace or every workspace; leaving with changes not saved asks first. Saved keys are
listed by name, scope, server and store; a key typed into a hidden field is emptied once sent, and no page ever shows a
key's value. **Try it** speaks one line with the workspace's saved voice and key, as a run would; the local voice is
tried only while its server runs.

The studio needs no account and no internet: its fonts and code come with flow-reel.

## `config`

Shows and changes the [global configuration](../guide/configuration.md#the-global-configuration), which sets the
defaults of every workspace on this computer, or the workspace's `flow-reel.json`.

```sh
npx flow-reel config set voice '{"adapter":"openai","speaker":"nova"}' --global
npx flow-reel config set voice.speaker coral          # this workspace's flow-reel.json
npx flow-reel config get voice.adapter
npx flow-reel config unset voice
npx flow-reel config list                             # what applies here, and from where
```

- `--local` is the default inside a workspace; outside one, give `--global`.
- A key is a dotted path, such as `voice.adapter` or `limits.render`. A value that reads as JSON is JSON (`30`,
  `true`, an object); anything else is text.
- `list` prints `key = value  (level)`, the level being `local`, `global` or `default`; with `--global` or
  `--local`, only that file's values. `--json` prints the rows.
- A change that would make the file invalid is refused, naming why.

## `key`

Saves the API keys voices use in the system keychain (macOS Keychain, Windows Credential Manager, the Secret Service
on Linux). Where no keychain answers, as on most CI runners, a key goes in `credentials.json` in the
[data folder](../guide/runs.md#where-runs-are), which only you can read, and `key set` says so each time.

```sh
npx flow-reel key set OPENAI_API_KEY                       # asks for the key, without showing it
printf %s "$KEY" | npx flow-reel key set MY_KEY --server https://tts.example.com --stdin --global
npx flow-reel key list
npx flow-reel key remove OPENAI_API_KEY
```

- **A key is never an argument,** and no command prints one. `--stdin` reads it from standard input.
- **Scope:** inside a workspace a key is local to it, unless `--global`; outside one, it is global. Two workspaces can
  hold different values under one name.
- **Server:** a key may reach one server only. A known provider's usual key (`OPENAI_API_KEY`, `GEMINI_API_KEY`, …)
  goes to that provider; any other key needs `--server <url>`.
- `list` prints each key's name, scope, server and store, never its value; `--json` prints them as an array.
- A `credentials.json` that others can read is refused, with the command that fixes it.

## `export`

```sh
npx flow-reel export reels/settings.reel.ts --md
npx flow-reel export reels/settings.reel.ts --gif
npx flow-reel export reels/settings.reel.ts --vertical
```

Writes a file made from the script's reel beside it in the output folder. Exporting again replaces it; the reel
itself is never changed.

- `--md`: `settings.md`, the video and what is said, timed, with paths relative to the file.
- `--gif`: `settings.gif`, for a pull request: 800 px wide at 10 frames a second, narrower when needed to stay under
  10 MB. It is made in the composer image by a run of its own, which takes its turn at heavy work: `--detach` returns
  at once, and `runs`, `watch` and `cancel` work on it as on any run. A reel too long for 10 MB fails, saying so.
- `--vertical`: `settings.vertical.mp4`, 1080 × 1920 (9:16), for phones and stories. `--square`:
  `settings.square.mp4`, 1080 × 1080, for feeds. The reel's video is cropped to the full height, following the
  reel's focus track (`focus.json`) and easing so it doesn't jitter. While a `zoomIn` holds the camera on an element,
  the crop keeps it whole, or from its start when it is wider than the crop. A card is shown whole, across the middle, over a
  blurred copy of itself. The captions are burned in, low in the picture, since feeds play muted; the sound is kept.
  A reel composed before `focus.json` existed is cropped in the middle: compose it again to follow the focus. Made by
  a run in the composer image, like `--gif`.

## `notes`

```sh
npx flow-reel notes reels/settings.reel.ts
```

Prints the open [notes](../guide/reels.md#notes-on-a-reel) on a script's reel as one request to paste to an agent:
each note's time, step and text. `--json`: one line per open note, with `id`, `ms`, `text`, `at`, `step`, `version`.
Notes are written in the studio; this command only reads them.

## `verify`

```sh
npx flow-reel verify reels/out/settings.reel
```

Checks a reel against its manifest. Runs without Docker.

| Exit | |
|---|---|
| 0 | whole and unaltered |
| 1 | a file is missing, extra or changed, and each is named |
| 2 | not a reel, or an invalid manifest |

## `compare`

```sh
npx flow-reel compare reels/out/a.reel /tmp/a.reel
```

Verifies both reels, then compares their steps, comments, voice, audio hashes, step starts (±150 ms) and effects.
Runs without Docker or FFmpeg. See [Compare two reels](../guide/reels.md#compare-two-reels).

| Exit | |
|---|---|
| 0 | match |
| 1 | valid, and different |
| 2 | invalid input, failed sync or a usage error |

## Environment

| Variable | |
|---|---|
| `FLOW_REEL_DATA_DIR` | Where [runs are kept](../guide/runs.md#where-runs-are). |
