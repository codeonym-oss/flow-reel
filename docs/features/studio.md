# The studio

The **studio** is flow-reel in your browser: every workspace on this computer, its reels and its runs. Watch a run
live, step through it, use its app when a script asks for a person, replay a reel beside its transcript and score,
leave notes on it, edit its script and share it. It runs on your computer and never leaves it.

```{image} ../_static/studio.jpg
:alt: A reel's page in the studio: the reel playing a code card, its transcript with the current step marked, and the sound's level under the player
```

```sh
npx flow-reel studio             # opens http://127.0.0.1:4777/ and stays in the terminal
npx flow-reel studio --no-open   # prints the address without opening a browser
```

Ctrl+C stops the studio. Runs go on without it: a run started from the studio is a run like any other, and the
terminal, an agent and the studio all see the same ones.

:::{note}
**The studio is yours alone.** It listens on `127.0.0.1` only, and the address it prints carries a key, good until the
studio stops. The browser keeps it as a cookie, and the studio refuses every request without it, from another site,
or for another host name. A port in use is an error: it never moves to another port by itself.
:::

## Workspaces

The sidebar holds the **workspace switcher**, the pages, Settings, whether the studio still answers, and the light or
dark theme. On a phone, the pages are in a bar at the bottom.

The switcher lists every workspace on this computer. **Add a workspace** takes a project's full path (`~/` works), or
**Browse** to pick its folder, and offers to make its `flow-reel.json` as [`init`](../reference/cli.md#init) does.
A pill at the top shows the run going on, and how many wait their turn.

## Home

Home lists **what needs you**, each with the one action that answers it:

- a run held for a person, or one that stopped or failed;
- a reel whose app changed, or whose script changed since it was made;
- runs whose files `clean` would remove, after showing how much.

Below it are the reels made lately, how the reels are doing over 14 days, what happened (runs started in a terminal
or by an agent appear within 2 seconds) and the last [checks](checks.md).

## Reels

Each workspace's reels as cards, with a still, their length and their state: current, changed, failed or not checked
lately.

- **Pick several** to recompose them together.
- **New script** makes `<name>.reel.ts` in the scripts folder from a starter that opens the app's address and says
  one comment. It never replaces a script.
- **Open a script** by its full path.
- **Check all now** checks every reel against its app.

## A reel's page

The reel's state and facts, **Check against the app** and **Recompose**, and six tabs.

Watch
: The reel with its captions, beside its transcript. Clicking a line or the score plays from there. Under the video
  are the sound's level every half second, in dBFS, and the **score**: one line per kind of word, a picture of each
  step, the steps, comments, sounds, effects and cards, on the reel's clock. **Fold** joins steps without a comment.

Notes
: Notes at moments of the reel, marked on its timeline. Pause where something should change and add one: it keeps the
  time, the step and the version. **Hand the notes to your agent** copies the open ones as one request. See
  [Reels](reels.md#notes-on-a-reel).

Script
: The script in an editor, with the lines changed since the reel marked. It completes flow-reel's and Playwright's
  words with their docs, shows a word's docs on hover and the call the caret is in, and underlines what TypeScript
  finds wrong, with nothing from the network. **Save** (Ctrl+S) never overwrites a change made elsewhere: the save is
  refused, and the editor offers to load the file or copy your text. **Run again on save** starts a run each time the
  file is saved with a change, until it is turned off or the studio stops.

Share
: The video and its captions, the Markdown export, the GIF and the vertical and square reels, the chapters, and a
  poster from the frame shown. See [Share and export](share-and-export.md).

Versions
: Each version of the reel compared with the one before it: the steps added, removed or reworded, the change in
  length and voice, and both reels side by side. See [Reels](reels.md#a-reels-versions).

Files
: The reel's files with their sizes, checked against its manifest.

### Keys in the player

| Key | Does |
|---|---|
| Space or `K` | play and pause |
| `←` `→` | move 5 seconds |
| `L` | loop the step being played |
| `C` | captions on or off |
| `F` | fill the screen; on the score, fold |
| `[` `]` | zoom the score in and out |
| `0` | fit the score |

The speed goes from 0.5× to 2×.

## Runs

**Watch** shows the runs going on and the ones waiting their turn. **History** lists every run, how it ended and what
can be done with it. **Trends** shows today's turns at heavy work, and where a run's time goes, phase by phase.

## A run's page

A run's page follows it live: its phases, its steps as they open, the **live picture** of its browser while it
records, and its journal. When it ends, **Open the reel** or **Run again**.

When a step fails, the page shows **the app as the step failed**: the picture kept at that moment, what the step
**looked for** and what was **on the page** instead, and **a fix to try**. **Copy the fix for your agent** copies it
as one request; **It's a bug in the app** notes that the reel should stay as it is.

## Step through a run

A run's page can hold the run at its next **gate**: before a phase, or before a step while it records. A held run
waits for you:

- **Step** lets it go on to the next gate, and hold there;
- **Release** lets it go on;
- **Cancel run** ends it.

Held while it records, the run stops capturing until it goes on, and the reel leaves the hold out: it looks as if
nobody stopped. The tab that holds a run controls it; another tab or computer only watches until it lets go.
[`flow-reel watch`](runs.md#watch-wait-and-cancel) prints who holds a run, where, and since when.

Nobody comes, and a held run stops after `limits.held` minutes (15). Its tab is closed, and it stops `limits.away`
minutes (5) later, unless someone lets it go on. A stopped run can be [resumed](runs.md#resume-a-run).

### Use the app while it is held

Held before a step while it records, the run is yours to use from the tab that holds it: the live picture takes your
clicks, wheel, keys and paste, and plays them on the run's screen. Log in, pick from a menu or fill a form by hand,
then let the script go on from there. A script that [asks a person](asking-a-person.md) holds the same way, for anyone
watching, and the first to use its app holds it.

None of it is in the reel, and none of it is written anywhere: not the run's folder, its log or the studio's. Keys
your browser keeps for itself, such as Ctrl+W or Ctrl+T, don't reach the app. Copying from the app to your computer
and dragging files in aren't there yet; a file chooser the app opens can be used in the picture.

## Settings

Settings edits the [settings](configuration.md) of **this workspace** or of **every workspace** (the global
configuration), each value showing the level it comes from:

- **Voice:** the voice, model, speaker and language, and **Try it** to hear the saved voice speak.
- **Keys:** the keys saved for cloud voices. A key is typed once and never shown again.
- **Cards and brand:** theme, accent, logo, fonts and how cards come in and go out.
- **Checks:** how often the studio [checks](checks.md#scheduled-checks) the workspace's reels: only when you
  check, every night or every week.
- **Time limits** and **Runs that keep their files**.

Changes are saved together with **Save changes**, or dropped with **Discard**.

## See also

- [Runs](runs.md): the same runs from the command line.
- [CLI: `studio`](../reference/cli.md#studio): its flags.
- [Make reels with Claude](../tutorials/with-claude.md): an agent's runs appear in the studio too.
