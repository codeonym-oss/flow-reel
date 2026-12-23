// What the studio's server and its web app say to each other (GH-109 decision 008). Types only: the server imports them,
// and the web app imports them with `import type`, so both sides are checked against the same shapes.
import type { Input } from "../composer/input.ts";

/** The version of the messages below; a client of another version is refused. */
export const STUDIO_API_VERSION = 1;

/** The screens of the studio, each at its own path. */
export const SCREENS = ["home", "reels", "runs", "run", "activity", "checks", "notes", "workspaces", "settings"] as const;
export type Screen = typeof SCREENS[number];

/** `GET /api/hello`: the studio answering, and which flow-reel it is. */
export interface Hello { v: typeof STUDIO_API_VERSION; version: string }

/** What the server sends on a WebSocket, as text. On a run's socket (`/ws?run=<id>`, GH-137 decision 001): `run` first,
 * then each batch of new `entries` followed by the `run` they lead to. */
export type ServerMessage = { v: typeof STUDIO_API_VERSION } & (
  | { type: "hello"; version: string }
  | { type: "run"; run: LiveRun }
  | { type: "entries"; entries: RunEntry[] }
  | { type: "problem"; error: string });

/** What the web app sends on a WebSocket, as text: on a run's socket, `cancel` (GH-137 decision 002), and `hold`,
 * `step` and `release`, which the tab's own control connection carries (GH-221 decision 001), as it carries the person's
 * `input` to a run the tab holds (GH-223). */
export type ClientMessage = { v: typeof STUDIO_API_VERSION } & (
  | { type: "ping" | "cancel" | "hold" | "step" | "release" }
  | { type: "input"; input: Input }
  /** Answers the interrupt that holds the run; `value` is what was typed for its input (GH-224). */
  | { type: "answer"; value?: string });
export type { Input };

/** Where a run is held: before a phase, or before a step (0-based) while it records. */
export type HeldGate = { before: "phase"; phase: string } | { before: "step"; step: number };

/** A line of a run's journal: what happened, and when. */
export interface RunEntry { at: string; type: string; phase?: string; [key: string]: unknown }

/** A watched run and the state its journal leads to. */
export interface LiveRun {
  id: string;
  /** Its workspace's id. */
  workspace: string;
  script: string;
  /** The script's path in the scripts folder. */
  path: string;
  startedAt: string;
  endedAt?: string;
  state: RunView["state"];
  /** The phase it is in, or ended in. */
  phase?: string;
  finished: string[];
  waiting?: { phase: string; behind?: string };
  cancelling: boolean;
  /** Who asked it to hold at its next gate. */
  holding?: string;
  /** Where it is held, who holds it, since when, and until when it waits for a person (GH-221). */
  held?: { gate: HeldGate; by: string; since: string; until?: string;
    /** What the script asks, held by `interrupt` (GH-224): Continue, or the value typed, answers it. */
    interrupt?: { message: string; input?: "text" | "secret" } };
  /** This tab holds it, or asked it to hold. */
  yours?: true;
  /** Why it ended, unless it is done. */
  why?: string;
  /** The reel, once done. */
  reel?: string;
  /** The phase it can go on from, once ended. */
  resume?: string;
  /** Why it can't go on, once ended. */
  lost?: string;
  /** None when the run has no voice. */
  voice?: string;
  /** The flow-reel that started it. */
  flowReel: string;
  /** A check (GH-168), a gif (GH-187), or a vertical or square reel (GH-294); a compose says nothing. */
  kind?: "check" | "gif" | "vertical" | "square";
  /** A failed check the person said is a bug in the app (GH-171): its reel is still right. */
  appBug?: true;
}

/** `POST /api/runs/resume`: let a run go on, as `flow-reel resume --detach`. */
export interface ResumeRun { run: string }

/** `GET /api/log?run=<id>`: the end of what the run's script, browser and renderer printed. */
export interface RunLog { text: string; cut: number }

/** A run as the lists show it (`GET /api/runs`). */
export interface RunView {
  /** `shop/12`. */
  id: string;
  workspace: string;
  script: string;
  startedAt: string;
  endedAt?: string;
  state: "queued" | "running" | "held" | "stopped" | "failed" | "done" | "cancelled";
  /** The phase it is in, or ended in. */
  phase?: string;
  /** The phases that are finished: of five, or of one for a check. */
  finished: number;
  /** It waits for its turn at heavy work, behind this run. */
  waiting?: { phase: string; behind?: string };
  /** Why it ended, unless it is done. */
  why?: string;
  /** It can go on from this phase, or can't, and why. */
  resume?: string;
  lost?: string;
  /** Its heavy files are still there, and their size. */
  files: boolean;
  bytes: number;
  /** How it was started (GH-157 decision 001). */
  from?: "terminal" | "studio" | "save" | "schedule";
  /** A check (GH-168), a gif (GH-187), or a vertical or square reel (GH-294); a compose says nothing. */
  kind?: "check" | "gif" | "vertical" | "square";
  /** A failed check the person said is a bug in the app (GH-171): its reel is still right. */
  appBug?: true;
}

/** A workspace on this computer (`GET /api/workspaces`). */
export interface WorkspaceView {
  id: string;
  /** The name commands use for it here. */
  slug: string;
  title: string;
  /** The first of its folders that still holds it, or the first it had. */
  root: string;
  /** None of its folders holds it any more. */
  missing: boolean;
  /** How many scripts it has; none when it is missing. */
  scripts: number;
  runs: number;
  /** Its newest run. */
  latest?: RunView;
  /** Its last runs, oldest first, at most 12: their state and how many seconds they took or have taken. */
  last: { state: RunView["state"]; seconds: number }[];
  /** The size of its runs' heavy files. */
  bytes: number;
  /** What its last scheduled checks started and skipped (GH-172). */
  checked?: ScheduledChecks;
}

/** What a workspace's last scheduled checks did: the checks they started, and the reels they skipped and why. */
export interface ScheduledChecks {
  version: 1;
  at: string;
  runs: { script: string; run: string }[];
  skipped: { script: string; why: string }[];
}

/** A run's turn at heavy work, or its wait for one (`GET /api/today?since=<ISO time>`). */
export interface TurnView {
  run: string;
  workspace: string;
  phase: string;
  /** Its turn, or waiting for it. */
  kind: "turn" | "wait";
  from: string;
  /** Going on when absent. */
  to?: string;
  state: RunView["state"];
}

/** `POST /api/workspaces`: a project's folder, absolute or from `~/`; `init` makes it a workspace first. */
export interface AddWorkspace { path: string; init?: { title: string } }
export type AddedWorkspace =
  | { added: { id: string; slug: string; title: string } }
  /** It has no flow-reel.json: what `flow-reel init` would propose. */
  | { needs: "init"; root: string; title: string; scripts: string };

/** `GET /api/folders?path=<folder>`: a folder's own folders, to choose a project's folder from; the home folder without
 * a path. Hidden folders are left out. */
export interface Folders {
  path: string;
  /** The folder above it; none at the top. */
  parent?: string;
  home: string;
  /** It holds a flow-reel.json. */
  workspace: boolean;
  folders: { name: string; workspace: boolean }[];
}

/** `GET /api/clean?workspace=<id>`: what Clean would remove now. `POST /api/clean` with `{ workspace }` removes it. */
/** `POST /api/seen`: when Home was opened before now; nothing the first time (GH-156 decision 002). */
export interface Seen { home?: string }

export interface CleanPreview { runs: number; bytes: number }
export interface Cleaned { runs: number; bytes: number }

/** The answer to a request that couldn't be done. */
export interface Problem { error: string }

/** What a script's last reel holds (GH-136 decision 001). */
export interface ReelCounts { steps: number; comments: number; sounds: number; effects: number; cards: number; ms: number }

/** A script of a workspace (`GET /api/scripts?workspace=<id>`). */
export interface ScriptView {
  /** Its path in the scripts folder without `.reel.ts`: `admin/refund`. */
  name: string;
  /** Its path in the scripts folder. */
  path: string;
  /** Its last reel, when it has one, and whether the script changed since. */
  reel?: ReelCounts & { at: string; changed: boolean };
  /** Its last composes, newest first, at most 5. */
  runs: RunView[];
  /** Its last check (GH-169). */
  check?: RunView;
  /** Run again on save is on. */
  onSave: boolean;
  /** Why the last run a save started couldn't start. */
  onSaveFailed?: string;
}

export interface ScriptsView {
  workspace: { id: string; slug: string; title: string; root: string; scripts: string };
  scripts: ScriptView[];
}

/** A script's source, and what changed since its last reel (`GET /api/script?workspace=&name=`). */
export interface ScriptSource {
  name: string;
  path: string;
  lines: string[];
  /** The file's hash, which a save names as the text it started from (GH-257 decision 002). */
  sha256: string;
  /** The lines (from 1) that changed since the last reel; "unknown" when its run's copy was cleaned. */
  changed: number[] | "unknown";
  /** It has no reel to compare with. */
  noReel?: true;
}

/** `POST /api/script`: the editor's text, saved only while the file still has the hash `from` (GH-257 decision 002). */
export interface SaveScript { workspace: string; name: string; text: string; from: string }
export interface SavedScript { sha256: string }

/** `POST /api/scripts`: a new script, `<name>.reel.ts` in the scripts folder, opening `url` (GH-260). */
export interface NewScript { workspace: string; name: string; url: string }

/** `POST /api/scripts/open`: a script's full path. */
export interface OpenScript { path: string }
export interface OpenedScript { workspace: string; slug: string; name: string }

/** `POST /api/runs`: run a script, as `flow-reel compose --detach`. */
export interface StartRun { workspace: string; name: string; kind?: "check" | "gif" | "vertical" | "square" }
export interface StartedRun { id: string }

/** `POST /api/on-save`: turn Run again on save on or off for a script. */
export interface OnSaveSwitch { workspace: string; name: string; on: boolean }

/** `GET /api/score?run=<id>`: a recorded run's score, from its cue sheet, on the recording's clock (GH-139 decisions 001,
 * 002). Step pictures are at `GET /api/step-picture?run=<id>&step=<index>` when `picture` is true. */
export interface Score {
  durationMs: number;
  steps: { index: number; comment?: string; startMs: number; endMs: number; picture: boolean }[];
  marks: ScoreMark[];
}

/** A sound, an effect or a card on the score: when, for how long, and what it is. */
export interface ScoreMark { lane: "sounds" | "effects" | "cards"; t: number; ms?: number; label: string }

/** `GET /api/reel?workspace=<id>&name=<script>`: a script's reel in the project's output folder, on the video's clock
 * (GH-155 decision 001); its files are at `GET /api/reel-file?workspace=&name=&path=`, with byte ranges. */
export interface ReelView extends Score {
  /** The reel's folder. */
  folder: string;
  /** The run that made it, while it still has its files: its steps' pictures are that run's. */
  run?: string;
  files: { path: string; bytes: number }[];
  bytes: number;
  voice?: string;
}

/** `GET /api/versions?workspace=&name=`: a reel's versions, newest first (GH-184). `run=<id>` on `/api/reel` and
 * `/api/reel-file` reads one while its files are kept. */
export interface VersionView {
  number: number;
  /** The compose that made it. */
  run: string;
  at: string;
  /** Its heavy files are kept: it can be watched and compared. */
  files: boolean;
  ms?: number;
  voice?: string;
  /** It is the reel in the output folder. */
  current?: true;
}

/** A step of one version against the other (GH-184 decision 001); numbers count from 1 in their own version. */
export interface StepChange { change: "added" | "removed" | "reworded"; before?: number; now?: number; was?: string; comment?: string }

/** `GET /api/versions/compare?workspace=&name=&from=&to=`: version `to` against version `from`. */
export interface VersionChanges {
  from: number;
  to: number;
  steps: StepChange[];
  /** How much longer `to` is, negative when shorter. */
  msDiff: number;
  voice?: { before?: string; now?: string };
  /** Both were composed from the same script. */
  sameScript: boolean;
}

/** A note on a reel (GH-185): its time in the reel, the step it was written at, and the version it was written on. */
export interface NoteView {
  id: number;
  ms: number;
  text: string;
  at: string;
  step?: { number: number; comment?: string };
  version?: number;
  run?: string;
  /** When it was resolved. */
  resolved?: string;
}

/** `GET /api/notes?workspace=&name=`: a reel's notes, open first, and the request for the open ones. `POST /api/notes`
 * takes `{workspace, name, ms, text}`; `POST /api/notes/resolve` takes `{workspace, name, id, resolved}`. */
export interface NotesView { notes: NoteView[]; version?: number; request?: string }

/** `GET /api/notes/all`: every reel that has notes, in every workspace whose folder is there. */
export interface NotedReel extends NotesView { workspace: string; name: string }

/** `GET /api/exports?workspace=&name=` (GH-186): the reel's folder, and the exports written beside it; `older` when
 * the reel was made again since; `making`, the run going on for each export a run makes (GH-187, GH-295). `POST /api/exports` takes
 * `{workspace, name, format: "md"}` and answers the same; a GIF is made by a run, `POST /api/runs` with `kind: "gif"`. */
export interface ExportsView {
  folder: string; files: { format: "md" | "gif" | "vertical" | "square"; path: string; at: string; bytes: number; older?: true }[]; making?: Partial<Record<"gif" | "vertical" | "square", string>>;
  /** The reel's chapters as video sites read them, one `m:ss Title` per line, when it has a chapter card (GH-261). */
  chapters?: string;
}

/** `GET /api/reel/check?workspace=&name=`: the reel's files against its manifest, as `flow-reel verify` (GH-155 decision 003). */
export interface ReelCheck { errors: string[]; differences: string[] }

/** What the app showed as a run failed at a step (`GET /api/failed?run=`; its picture: `/api/failed-picture?run=`, GH-170). */
export type { FailedPage } from "../composer/schema/failed.ts";

/** A fix to try for a step that failed in the app (`GET /api/fix?run=`, GH-171). */
export interface Fix {
  /** The script, in the scripts folder, and the line to change, from 1. */
  script: string;
  line: number;
  before: string;
  /** The line with the new name; none when the line doesn't hold the old name as text. */
  after?: string;
  was: string;
  now: string;
  /** How the new name was found: where the reel's run acted, or the nearest name. */
  by: "place" | "name";
  /** The step's comment names the old label too. */
  comment?: true;
}
/** Says a failed check is a bug in the app (`POST /api/runs/app-bug`). */
export interface AppBug { run: string }

/** A saved key as the Settings screen shows it: never its value (GH-209). */
export interface KeyView { name: string; scope: "global" | "local"; workspace?: string; server: string; store: "keychain" | "file" }

/**
 * `GET /api/settings?workspace=<id>`: in a workspace, what applies and from which level; without one, the global
 * configuration. The global keys and the workspace's own, and every voice.
 */
export interface SettingsView {
  workspace?: { id: string; slug: string; title: string; root: string };
  rows: { key: string; value: unknown; level: "local" | "global" | "default" }[];
  keys: KeyView[];
  /** Every voice, with what it can say and what it uses when nothing is set. */
  voices: { name: string; cloud: boolean; key?: string; speaker: string; language: string; speakers?: string[]; languages?: string[];
    model?: string; baseUrl?: string }[];
  /** The settings the screen offers a control for, by dotted key: the values each takes, and the default. `global`: the
   * global configuration takes it too; the others are a workspace's own. */
  settable: Record<string, { choices?: readonly string[]; default?: unknown; global: boolean }>;
  /** The card themes, with the colours a swatch shows. */
  themes: { name: string; bg: string; fg: string; accent: string }[];
}

/** `POST /api/settings`: sets a key to a value as typed, or unsets it without one, as `flow-reel config` does. */
export interface ChangeSetting { level: "global" | "local"; workspace?: string; key: string; value?: string }
export interface ChangedSetting { file: string }

/** `POST /api/keys`: saves a key, as `flow-reel key set` does; the answer is the saved key. */
export interface SaveKey { name: string; scope: "global" | "local"; workspace?: string; server?: string; value: string }
/** `POST /api/keys/remove`. */
export interface RemoveKey { name: string; scope: "global" | "local"; workspace?: string }

/** `POST /api/voice/try` with `{ workspace }`: one line in the workspace's voice, as WAV in base64. */
export interface TriedVoice { voice: { adapter: string; voice: string; seed: number; language: string }; text: string; audio: string }
