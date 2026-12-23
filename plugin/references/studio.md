# The studio

`npx flow-reel studio` opens a page in the person's browser, on this computer only, with no account. It shows every
workspace on the computer, and runs started by you in a terminal appear in it within 5 seconds. You don't use it
yourself: it is where the person watches, answers and leaves feedback while you work.

## What the person can do there

| Page | What it does |
|---|---|
| **Home** | What needs them: a held run, a run that stopped or failed, a reel whose app or script changed. |
| **Reels** | Every reel as a card with its state; find, filter and group them, **Check all**, check or recompose several. |
| **A reel's page** | **Watch** (the reel, its transcript, its notes and its score), **Script** (an editor; **Run again on save**), **Share** (GIF, vertical, square, Markdown, poster), **Versions**, **Files**. |
| **Runs** | Every run; a run's page shows the app live while it records, its steps, log and journal. |
| **Notes**, **Checks**, **Activity** | The notes on every reel; which reels still match their app; how runs went and where their time goes. |
| **Workspaces** | Each workspace, what needs the person there, adding one and cleaning its files. |
| **Settings** | The voice, keys, runs, cards and brand of a workspace or of every workspace; **Try it** speaks a line. |

## While a run composes

- **Tell the person where to watch** when a compose is long or the script has an `interrupt`: the run's page, under
  Runs. Start the run with `--detach`, then `npx flow-reel wait <script>`.
- **An `interrupt`** holds the run with its message on that page. The person answers it there: **Continue**, a value
  typed (unseen for `input: "secret"`), or acting in the live picture until the `until` element appears. Never answer
  one yourself, and never ask for the secret in the chat.
- **Hold, Step, Release:** the person can hold a run at its next gate (a phase, or a step while it records), step one
  gate at a time, and use the app by hand while it is held. The reel leaves the hold out. A held run nobody comes back
  to stops after `limits.held` minutes; `resume` goes on from there.
- `npx flow-reel watch <script>` prints who holds a run, where, and since when.

## Feedback as notes

The person can leave **notes** at moments of a reel on its Watch tab. `npx flow-reel notes <script>` prints the open
ones as one request, each with its time and step. Read it at the start of a reshoot, and map each note to its step as
`skills/reshoot/SKILL.md` says.

## What not to do

- Don't open the studio for the person unasked, and don't stop one you didn't start: Ctrl+C stops the studio, runs go on.
- Never put the studio's address with its `?key=` into a script, a file or a commit: the key is the person's session.
