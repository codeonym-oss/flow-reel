# Runs

Every compose is a **run**. It goes through five **phases**: it records the script, speaks the comments, plans the
timeline, renders the video and publishes the reel. It has its own process, so it goes on when the terminal that
started it closes.

```sh
npx flow-reel compose reels/settings.reel.ts             # shows the run until its reel is there
npx flow-reel compose reels/settings.reel.ts --detach    # starts it and returns
```

A run works on its own copy of the scripts folder. You can change a script while it composes: the run keeps the one it
started with.

## Name a run

| Name | Means |
|---|---|
| `settings` | the script's latest run in this workspace |
| `12` | run 12 of this workspace |
| `shop/12` | run 12 of the workspace `shop`, from any folder |

`cancel` and `resume` change a run. When a script's name fits several, they refuse and list them.

## Watch, wait and cancel

```sh
npx flow-reel watch settings     # shows it to its end; Ctrl+C only stops watching
npx flow-reel wait settings      # says nothing; the exit code says how it ended
npx flow-reel logs settings      # what the script, the browser and the renderer printed
npx flow-reel cancel settings    # ends it, and its container
```

Ctrl+C in a plain `compose` cancels its run. Pressed again, it leaves without waiting. A cancelled run leaves the
project as it was.

## Resume a run

A run that **stopped** (its process was killed, the computer went off) or **failed** (the voice refused, a phase took
too long) keeps what it finished:

```sh
npx flow-reel resume settings
```

It goes on from the phase that was cut off, with the scripts and settings it started with. What is finished is checked
first, and made again if a file changed.

**A recording is never repeated by itself**, because your script may have changed data in the app. If the recording is
missing, `resume` refuses, and says which `compose` starts a new run.

## Check a script against the app

A **check** is a run with one phase: it replays the script's steps in the app, with no capture, no voice and no video,
to see that they still work. It takes about as long as the script itself, and publishes nothing.

```sh
npx flow-reel check reels/settings.reel.ts
```

A check that fails names the step whose target is gone, and keeps a picture of the page as it failed; the studio shows
it on the run's page, with what the step looked for and what was there instead. A recording that fails at a step keeps
one too. Watch, wait, cancel and the history work as for any run. A
check takes its turn like a recording, keeps its files for as many runs as `keepRuns` says, apart from the composes,
and is limited by `limits.record`.

The studio can also check a workspace's reels on its own, while it runs: each night or each Monday, at the time you say,
one after the other. It is off until `checks` in `flow-reel.json` turns it on, because a check clicks and types in the
app for real: turn it on only for scripts whose app is safe to use every night, such as one on your computer. A reel
whose app doesn't answer is skipped, and Home says so with what the checks found. A time missed while the studio was
closed is not caught up: Reels' "Check all now" does it.

```json
{
  // ...
  "checks": { "every": "night", "at": "02:00" }
}
```

## A GIF, a vertical or a square reel

`flow-reel export <script> --gif`, `--vertical` or `--square` is a run too, of one phase: it makes that file from the
reel in the composer image and writes it beside the reel. It takes its turn like a render, is limited by `limits.render`, and keeps its files for as
many runs as `keepRuns` says, apart from the composes and checks. See [Share a reel](reels.md#share-a-reel).

## Several runs at once

A recording, a render and the local voice each need most of a computer, so runs take turns at them, in the order they
asked. A waiting run says which one it is behind. Cloud voices don't wait.

Two runs of one script publish in the order they were started: an older run never replaces a newer one's reel. It is
done all the same, and says where its own reel is.

## Hold a run

The studio's run page holds a run at its next **gate**: before a phase, or before a step while it records. A held run
waits for you: **Step** lets it go on to the next gate and hold there, **Release** lets it go on, and **Cancel run**
ends it. Held while it records, the run stops capturing until it goes on, and the reel leaves the hold out: it looks as
if nobody stopped. The tab that holds a run controls it; another tab or computer only watches until it lets go. `watch`
prints who holds a run, where, and since when.

Nobody comes, and a held run stops after `limits.held` minutes (15). Its tab is closed, and it stops `limits.away` minutes
(5) later, unless someone lets it go on. A stopped run can be resumed.

### Use the app while it is held

Held before a step while it records, the run is yours to use from the tab that holds it: the live picture takes your
clicks, wheel, keys and paste, and plays them on the run's screen. Log in, pick from a menu or fill a form by hand, then
let the script go on from there. A script that [asks a person](scripts.md#asking-a-person) holds the same way, for
anyone watching, and the first to use its app holds it. None of it is in the reel, and none of it is written anywhere: not the run's folder,
its log or the studio's. Keys your browser keeps for itself, such as Ctrl+W or Ctrl+T, don't reach the app. Copying
from the app to your computer and dragging files in aren't there yet; a file chooser the app opens can be used in the
picture.

## Time limits

A phase that hangs ends with its limit's name. The defaults are 60 minutes for recording, 60 for voicing and 120 for
rendering. `held` and `away` are how long a [held run](#hold-a-run) waits for a person; the time it waits doesn't
count against its phase's limit. Change them in `flow-reel.json`:

```json
{
  // ...
  "limits": { "record": 20, "voice": 90 }
}
```

## The history

```sh
npx flow-reel runs           # this workspace's runs, and what can be done with each
npx flow-reel runs --all     # every workspace's on this computer
```

A run's journal and log are kept. Its **heavy files** (the recording, the clips, the video) are kept for the last five
finished runs of each script; `keepRuns` in `flow-reel.json` changes the number. A run that is going, or can go on, is
never trimmed.

`npx flow-reel clean` removes every finished run's heavy files. It shows them and asks first; in CI, pass `--yes`.

## Where runs are

Nothing of a run is in your project but its finished reel. Runs are in flow-reel's **data folder**:

| System | Folder |
|---|---|
| Linux | `~/.local/share/flow-reel` (`$XDG_DATA_HOME/flow-reel`) |
| macOS | `~/Library/Application Support/flow-reel` |
| Windows | `%LOCALAPPDATA%\flow-reel` |

`FLOW_REEL_DATA_DIR` names another one. Deleting the folder removes every run, and nothing else.
