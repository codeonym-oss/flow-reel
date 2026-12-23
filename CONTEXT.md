# The flow-reel language

flow-reel turns a **script** into a **reel**. A person or an agent writes the script; the **composer** compiles
it, the same way every time.

This file is the project's vocabulary. Use these words, with these meanings, in code, documentation, commit
messages, issues and the plugin. Each concept has one word; the "avoid" words are older or looser names for it.

> **Status:** this is the 0.2 language, with cards (GH-76) and workspaces (GH-108). Scripts use it (`script`, `comment`, `sound`, the effects
> `flash`, `zoomIn`, `zoomOut`, `speedUp` and `skip`, the `card` words, `flow-reel compose`), and a compose writes a
> reel. `showFrame` was retired for `card.image` in 0.5.

## Where the work lives

**Workspace**
A project made ready for flow-reel with `flow-reel init`: one `flow-reel.json` at its root gives it an id, a slug and a
title, and says where its scripts and reels are. Two checkouts of a project are the same workspace.
_Avoid:_ project (the person's app and its code), repository.

**Scripts folder**
The one folder of a workspace that holds its scripts and everything they use: helpers, images, card pages, the brand's
logo and fonts. A running script can read nothing else. `reels/` unless the workspace says otherwise.

**Output folder**
Where a workspace's finished reels go: `reels/out/` unless the workspace, or one compose, says otherwise.

**Alias**
A name for a workspace on one computer, used when another workspace there has the same slug.

**Data folder**
flow-reel's own folder on the person's computer, outside every project. Runs live there.
_Avoid:_ app data, cache.

## What a person writes

**Script**
The file a person or an agent writes: the E2E tool's own script, plus flow-reel words. It is named `*.reel.ts` or
`*.reel.js`; its **name** is its path in the scripts folder without that ending, such as `admin/refund`.
_Avoid:_ scenario, flow, demo.

**Step**
One action in a script, together with whatever is attached to it.
_Avoid:_ phase.

**Comment**
A spoken line. The composer turns it into voice audio and a caption.
_Avoid:_ narration.

**Sound**
A short sound effect placed at a moment.
_Avoid:_ audio, SFX.

**Effect**
A change to the picture written in the script: a flash (`flash`), a zoom in or out (`zoomIn`, `zoomOut`), a speed-up
(`speedUp`), a skip (`skip`). An explicit zoom holds the camera until the zoom out.
_Avoid:_ visual effect, SFX.

**Speed-up**
A stretch of the script, wrapped in `speedUp(factor, …)`, that plays faster in the reel, with a badge showing the
factor. Only actions go inside it.
_Avoid:_ fast-forward, time-lapse, play speed.

**Skip**
A stretch of the script, wrapped in `skip(…)`, cut from the reel and replaced by a card saying how long was cut. Only
actions go inside it.
_Avoid:_ cut, jump, time skip.

Comment, sound and effect are the three families of flow-reel words. Each can stand alone in a script or be chained
on the element it is about. Cards are the fourth: they stand alone. Overlays are the fifth: a callout and a highlight
chain on their element, and a lower third stands alone.

**Card**
A designed screen the composer inserts into the reel where the script awaits it: an intro, a chapter, a feature, an
image, a before and after, code, a diagram, a chart, a table, a terminal session, a quote, steps, an outro, or a custom card. The app stops on its frame, the card plays with a transition in and out, and the app resumes where it
left. The skip card is a card too.
_Avoid:_ slide, title screen, frame (a frame is one picture of the video).

**Beat**
A part of a diagram or steps card and the sentence said while it builds, written in the card's `beats`. Each beat is
a step of its own, said while the card shows.
_Avoid:_ slide, segment, chunk.

**Custom card**
A card the person writes as an HTML page in the scripts folder, with its own CSS, JavaScript, images and fonts, and
shows with `card.custom(page, props)`.
_Avoid:_ template, component.

**Overlay**
Something drawn over the app while it runs, from where the script awaits it until the script's next action: a callout
or a highlight on an element (`locator.callout`, `locator.highlight`), drawn on the app so it moves with the camera,
a lower third (`lowerThird`), drawn on the screen, or the keys a `press` presses, as keycaps on the screen for a moment.
_Avoid:_ annotation, tooltip, badge (the speed-up's).

**Transition**
How a card comes in or goes out: `fade`, `slide`, `wipe`, `zoom`, `blur`, `iris` or `cut`.
_Avoid:_ animation (what moves inside a card).

**Brand**
How a reel's cards and overlays look, set once in `flow-reel.json`: the theme, an accent colour, a logo, fonts and the default
transitions.
_Avoid:_ style, skin.

**Theme**
One of the colour sets a card is drawn in: `ink`, `paper`, `ocean` or `ember`.
_Avoid:_ palette, colour scheme.

## What compiles it

**Composer**
The container image that compiles a script into a reel. The verb is **compose**. One image composes with every voice.
_Avoid:_ runner, recorder, full image, cloud image.

**Voice server**
The local voice's own container image, which keeps its model loaded and answers the speech API on 127.0.0.1. A run
that needs it starts it, and it stops after 30 minutes without a request.
_Avoid:_ TTS worker, voice image.

**Run**
One compose, check or gif of one script, from start to end: its request, its copy of the scripts folder, its phases' results and its
reel, in one numbered folder of the data folder. A run works on one version of the scripts, whatever changes meanwhile.
_Avoid:_ job, build, session, execution.

**Phase**
One part of a run: **record** replays the script and captures it, **voice** speaks the comments (the run's process asks the voice, and a container turns its answers into clips), **plan** decides the
timeline, **render** makes the video, **publish** puts the reel in the output folder. Each reads earlier results and
leaves its own. A check has one phase, **check**; a gif one, **gif**.
_Avoid:_ stage, stretch (a sped-up or skipped part of a script).

**Check**
A run that replays a script's steps in the app, with no capture, voice or video, to see that they still work. The verb
is **check**. It publishes nothing.
_Avoid:_ test, dry run, rehearsal.

**Gif**
A run that makes the GIF export of a script's reel, in the composer image, from a copy of the reel's video, and writes
it beside the reel.
_Avoid:_ animation, conversion.

**State**
What a run is doing now: **queued**, **running**, **held** (waiting for a person), or ended: **done**, **failed** (an error in
the script, the app, the voice or the render), **stopped** (it ended without an error and without finishing) or
**cancelled** (a person ended it).
_Avoid:_ status, interrupted.

**Journal**
Everything that happened to a run, one entry at a time, appended and never changed. The entries in order are the run.
`journal.jsonl` in a run.
_Avoid:_ log (a run's log is what its containers and its script print).

**Gate**
A point where a run can be held: before each phase, and before each step while it records.
_Avoid:_ breakpoint, checkpoint.

**Controlling client**
The one connection that holds a run, and alone may step or release it, use its screen or answer it: a studio tab.
Others watch. Gone, the run waits `limits.away` minutes, then stops. A run an interrupt holds is nobody's until
someone uses its screen.

**Redaction**
An element a script's `redact` covers, in the page, for the rest of the run; what is typed into it is kept as a mask.
_Avoid:_ masking (a mask is what is kept of typing), blurring (one of its two styles).

**Interrupt**
A script's `interrupt`: it holds the run inside its step, with a message, until a person answers it or its element
appears. The recording stops meanwhile.
_Avoid:_ prompt, pause.
_Avoid:_ owner (a run's owner is its process), driver.

**Heavy work**
A recording, a render or a local voice. Runs do it in **turns**, one at a time on a computer, in the order they asked.
_Avoid:_ slot, lease.

**Tracker**
The index of the runs on a computer, made from their journals, which are the truth.

**Heavy files**
What a finished run keeps only for a while: its copy of the scripts, its results and its kept reel. Its **history** (its
request, journal and log) stays.

**Result**
What a phase leaves in its run, complete or not there at all, and what it was made from.
_Avoid:_ artifact, output.

**Cue sheet**
What recording a script produced besides the capture: its steps and its events, timed. Later phases read it and never the
script. `cues.json` in a run.

**Integration**
The adapter between the composer and one E2E tool, such as Playwright.
_Avoid:_ driver.

**Voice**
The speech model that speaks comments. It may be local or a cloud service. A workspace without one composes silent
reels, with captions.
_Avoid:_ TTS, transcription model.

**Saved key**
An API key kept by `flow-reel key set`, in the system keychain or a `credentials.json` only its owner can read. It has a
name, a scope (global, or local to one workspace) and the one server it may reach. Its value is never written to a
setting, a run, a reel or a log.
_Avoid:_ secret, token, credential.

**Settings**
Which integration and voice the composer uses, and the voice's speaker and language. They come from flags, then the
workspace's `flow-reel.json`, then the **global configuration**, then the defaults.

**Global configuration**
`config.json` in flow-reel's data folder: the settings every workspace on this computer starts from. The workspace's
`flow-reel.json` is the **local** configuration.
_Avoid:_ user config, home config.
_Avoid:_ options (a script's own options, such as `url` and `autoZoom`).

**Recording**
The raw pictures of the app the composer makes, one for each frame that changed, while the integration replays the script, kept in the run. It is an
intermediate, not the result.
_Avoid:_ using "recording" for the finished video or for the act of composing.

**Polish**
The picture treatment the composer applies by default, without any word in the script: the drawn cursor, click
ripples, zoom on click and following the cursor. An effect in the script overrides it, and `autoZoom: false` turns
its zoom off.

**Insertion**
Frames the composer puts into the video's timeline that the recording doesn't have: a hold, which repeats a frame so
a comment can finish, or a card. The recording resumes on the frame it left.

**Port**
A boundary of the composer's core that has more than one possible implementation. There are five: integration,
voice, reel store, card painter and projector.

**Projector**
What draws the video's frames, from the recording's pictures, the drawn cards and overlays, the pointer and the
camera, and encodes them.

**Card painter**
What draws a card's or an overlay's page frame by frame, on a frozen clock, with the network off. Today it is a headless Chromium.

**Card runtime**
The browser code built-in cards draw with, such as the code card's highlighter and the diagram card's Mermaid: bundled with flow-reel and served to
the card page from the card origin, so nothing loads from the network.

**Reel store**
Where a reel is written and read. Today it is a folder.

## What comes out

**Reel**
The whole compiled result of one script: one folder holding the video, the transcript, the captions, the event log,
the audio and the manifest.
_Avoid:_ cassette, output, take.

**Version**
One of a reel's makings: a compose of its script that ended done, numbered in the order they started. The reel in the
output folder is one of them; the others are read from their runs while their heavy files are kept.
_Avoid:_ revision, take.

**Note**
A person's remark at a moment of a reel: its time, the step it falls in, a text, and whether it is resolved. Kept in
the data folder, never in the project; flow-reel never applies one, an agent does.
_Avoid:_ comment (a comment is what a step says).

**Export**
A file made from a reel to take it elsewhere, written in the output folder beside it as `<script>.<format>`: Markdown
for the docs, a GIF for a pull request. Never part of the reel: its manifest doesn't list it.
_Avoid:_ render (a phase of a compose), output.

**Manifest**
The file in a reel that lists what the reel contains and how it was composed.

**Transcript**
The timed text of the comments, inside the reel.

**Captions**
The comments as subtitle files, timed from the transcript.

**Event log**
The timed record of what happened on screen while composing: pointer movement, clicks, typing, sounds and effects.
Polish and effects are rendered from it.

**Reel cache**
The voiced comments kept with a reel, so composing an unchanged comment again reuses its audio instead of
asking the voice for it. It is the previous reel's clips, copied into the run: one is reused when its comment and the voice's settings
are the same and the clip still matches its hash.

## What teaches it

**Plugin**
The skills and references that teach an agent this language: what to use, when, how and why.

## How the terms relate

- A **workspace** has one **scripts folder** and one **output folder**; a **script** gives one reel.
- A **script** is made of **steps**. A step can carry **comments**, **sounds** and **effects**, and show **cards**.
- A card follows the **brand**: its **theme** and its **transitions**, unless the card sets its own. An **overlay**
  follows its theme too.
- The **composer** composes one script into one **reel**.
- The composer replays the script through an **integration** and speaks its comments with a **voice**.
- Composing a script is one **run**, made of **phases**. While replaying, the composer makes a **recording** and a **cue
  sheet**. It then applies **polish** and the script's effects to produce the reel's video and its **event log**.
- A reel holds the video, the **transcript**, the **captions**, the event log, the audio and the **manifest**.
- The same script, with the same **reel cache**, composes to the same reel.
- The **plugin** teaches an agent to write scripts. It contains no composing logic.

## In use

> "The script comments on the login step and adds a success sound. Composing it with the local voice gives a
> reel whose transcript has two comments."

> "Zoom on click is polish, so the script doesn't ask for it. This step needs the camera on the chart, so it
> carries a zoom effect, which overrides the polish for that step."
