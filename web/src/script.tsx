// A reel's page (GH-155): Watch the reel, its Script (the source with the lines changed since the reel, Run again on
// save, the last runs), and its Files checked against the manifest. A script with no reel yet opens on its Script.
import { useEffect, useRef, useState } from "preact/hooks";
import type { OpenedScript, ReelCheck, ReelView, SavedScript, ScriptSource, ScriptsView, ScriptView, StartedRun, ExportsView, NotesView, NoteView, VersionChanges, VersionView, WorkspaceView } from "../../src/studio/api.ts";
import { isGoing, send, shown, size, usePolled, when } from "./data.ts";
import { type Editor, createEditor } from "./editor.ts";
import { scriptHelp } from "./language/help.ts";
import { Replay, reelUrl } from "./reel.tsx";
import { navigate } from "./route.ts";
import { checkedAt, stateOf } from "./reels.ts";

type Tab = "watch" | "notes" | "script" | "share" | "versions" | "files";
/** The exports a run makes in the composer image (GH-187, GH-294). */
type Made = "gif" | "vertical" | "square";
const TABS: Record<Tab, string> = { watch: "Watch", notes: "Notes", script: "Script", share: "Share", versions: "Versions", files: "Files" };
const length = (ms: number) => `${Math.floor(ms / 60_000)}:${String(Math.round(ms / 1000) % 60).padStart(2, "0")}`;

export function ReelPage({ slug, name, toast }: { slug: string; name: string; toast: (text: string) => void }) {
  const list = usePolled<WorkspaceView[]>("/api/workspaces");
  const workspace = list.data?.filter((one) => one.slug === slug).sort((a, b) => Number(a.missing) - Number(b.missing))[0];
  if (list.error && !list.data) return <section class="screen"><div class="problem" role="alert">{list.error}</div></section>;
  if (!list.data) return null;
  if (!workspace || workspace.missing) {
    return <section class="screen"><div class="problem" role="alert">{workspace ? `${workspace.title}'s folder is gone: ${workspace.root}` : `There is no project ${slug} on this computer.`} <a href="/reels">All reels</a></div></section>;
  }
  return <Page key={`${workspace.id}/${name}`} workspace={workspace} name={name} toast={toast} />;
}

function Page({ workspace, name, toast }: { workspace: WorkspaceView; name: string; toast: (text: string) => void }) {
  const view = usePolled<ScriptsView>(`/api/scripts?workspace=${workspace.id}`);
  const script = view.data?.scripts.find((one) => one.name === name);
  const [tab, setTab] = useState<Tab>();
  const [starting, setStarting] = useState(false);
  if (view.error && !view.data) return <section class="screen"><div class="problem" role="alert">{view.error}</div></section>;
  if (!view.data) return null;
  if (!script) return <section class="screen"><div class="problem" role="alert">{workspace.title} has no script {name}. <a href="/reels">All reels</a></div></section>;
  const shownTab: Tab = script.reel ? tab ?? "watch" : "script";
  const last = script.runs[0];
  const going = last && isGoing(last) ? last : undefined;
  const why = stateOf(script);
  const checking = script.check && isGoing(script.check) ? script.check : undefined;
  const checked = checkedAt(script);
  const lastCheck = script.check?.endedAt && script.check.state === "done"
    ? Math.max(1, Math.round((Date.parse(script.check.endedAt) - Date.parse(script.check.startedAt)) / 1000)) : undefined;
  const run = async (kind?: "check") => {
    setStarting(true);
    try { toast(`${(await send<StartedRun>("/api/runs", { workspace: workspace.id, name, ...(kind ? { kind } : {}) })).id} started.`); view.refresh(); }
    catch (error) { toast((error as Error).message); }
    setStarting(false);
  };
  return (
    <section class="screen" aria-labelledby="screen-title">
      <div class="hd">
        <h1 id="screen-title">{name}</h1>
        <span class="sub">{workspace.title}{script.reel ? ` · ${length(script.reel.ms)} · made ${when(script.reel.at)}` : " · no reel yet"}</span>
        {typeof why === "object" && "failed" in why ? <a class="st failed" href={`/run/${last!.id}`}>Last run failed</a>
          : typeof why === "object" ? <a class="st changed" href={`/run/${why.check.id}`} title={why.app}>App changed</a>
          : why === "changed" ? <span class="st changed">Script changed since this reel</span>
          : why === "unchecked" ? <span class="st stopped">Not checked since {checked ? when(checked) : "it was made"}</span>
          : why === "current" ? <span class="st done" title="Its script hasn't changed since the reel, and its steps worked in the app in the last 7 days">Current</span> : null}
        <span class="sp" />
        {script.reel && !going && (checking ? <a class="btn" href={`/run/${checking.id}`}>Watch the check</a>
          : <button class="btn" disabled={starting} title="The script's steps in the app, with no voice or video" onClick={() => run("check")}>Check it against the app now</button>)}
        {going ? <a class="btn primary" href={`/run/${going.id}`}>Watch the run</a>
          : <button class={`btn ${script.reel && !script.reel.changed ? "" : "primary"}`} disabled={starting} onClick={() => run()}>
            {starting ? "Starting…" : script.reel ? "Recompose" : "Make the reel"}</button>}
      </div>
      {script.reel && checked && <p class="faint small">Steps worked in the app {checked === script.reel.at ? "when the reel was made" : when(checked)}{lastCheck ? ` · a check takes about ${lastCheck} s` : ""}.</p>}
      {starting && <p class="faint small">The first run on this computer pulls the composer's image: it can take minutes.</p>}
      <div class="pagetabs" role="tablist" aria-label={`${name}, its reel`}>
        {(Object.keys(TABS) as Tab[]).filter((one) => script.reel || one === "script").map((one) => (
          <button role="tab" id={`tab-${one}`} aria-selected={one === shownTab} aria-controls="tab-panel" onClick={() => setTab(one)}>{TABS[one]}</button>
        ))}
      </div>
      <div id="tab-panel" role="tabpanel" aria-labelledby={`tab-${shownTab}`} class="tabpanel">
        {shownTab === "watch" ? <Replay workspace={workspace.id} name={name} />
          : shownTab === "script" ? <ScriptTab id={workspace.id} script={script} toast={toast} refresh={view.refresh} />
          : shownTab === "notes" ? <Notes key={script.reel?.at} workspace={workspace.id} name={name} toast={toast} />
          : shownTab === "share" ? <Share key={script.reel?.at} workspace={workspace.id} name={name} toast={toast} />
          : shownTab === "versions" ? <Versions key={script.reel?.at} workspace={workspace.id} name={name} />
          : <Files workspace={workspace.id} name={name} toast={toast} />}
      </div>
    </section>
  );
}

function ScriptTab({ id, script, toast, refresh }: { id: string; script: ScriptView; toast: (text: string) => void; refresh: () => void }) {
  const flip = async () => {
    try {
      const { on } = await send<{ on: boolean }>("/api/on-save", { workspace: id, name: script.name, on: !script.onSave });
      if (on) toast(`Run again on save is on for ${script.path}.`);
      refresh();
    } catch (error) { toast((error as Error).message); }
  };
  return (
    <div class="sel">
      <div class="card actions">
        <div class="toggle">
          <button class="sw" role="switch" aria-checked={script.onSave ? "true" : "false"} aria-labelledby="onsave-label" onClick={flip} />
          <span id="onsave-label"><b>Run again on save</b><br />
            <span class="muted small">{script.onSave
              ? `On. Saving ${script.path} starts a run; if one is going on, the new one waits for it.`
              : "Off. When on, every save of this file repeats the script's real actions in your app."}</span>
            {script.onSaveFailed && <><br /><span class="why small">The last one couldn't start: {script.onSaveFailed}</span></>}
          </span>
        </div>
        {script.runs.length > 0 && <div class="runs">
          <span class="label">Last runs</span>
          {script.runs.map((one) => (
            <a key={one.id} class="runline" href={`/run/${one.id}`}>
              <span class={`st ${shown(one)}`}>{one.id}</span><span class="faint mono">{when(one.startedAt)}</span>
            </a>
          ))}
        </div>}
      </div>
      <Source id={id} name={script.name} toast={toast} />
    </div>
  );
}

function Source({ id, name, toast }: { id: string; name: string; toast: (text: string) => void }) {
  const polled = usePolled<ScriptSource>(`/api/script?workspace=${id}&name=${encodeURIComponent(name)}`);
  const host = useRef<HTMLDivElement>(null);
  const editor = useRef<Editor | undefined>(undefined);
  // The file's text the editor started from, and its hash: a save names it (GH-257 decision 002).
  const base = useRef<{ text: string; sha256: string } | undefined>(undefined);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  /** The file changed elsewhere while the person had unsaved changes: their text stays until they choose. */
  const [conflict, setConflict] = useState<string>();
  const dirtyNow = useRef(false);
  dirtyNow.current = dirty;
  const source = polled.data;

  const save = async () => {
    const current = editor.current;
    if (!current || !base.current || saving) return;
    const text = current.text();
    setSaving(true);
    try {
      const { sha256 } = await send<SavedScript>("/api/script", { workspace: id, name, text, from: base.current.sha256 });
      base.current = { text, sha256 };
      setDirty(false);
      setConflict(undefined);
      polled.refresh();
    } catch (error) {
      const message = (error as Error).message;
      if (message.includes("changed since you opened it")) setConflict(message); else toast(message);
    }
    setSaving(false);
  };
  const saveRef = useRef(save);
  saveRef.current = save;

  useEffect(() => {
    if (!host.current) return;
    editor.current = createEditor(host.current, `${name}'s script`, () => {
      setDirty(editor.current!.text() !== base.current?.text);
    }, () => void saveRef.current(), [scriptHelp]);
    return () => { editor.current?.view.destroy(); editor.current = undefined; };
  }, []);

  useEffect(() => {
    if (!source || !editor.current) return;
    const text = source.lines.join("\n");
    if (base.current?.sha256 === source.sha256) {
      editor.current.load(dirtyNow.current ? editor.current.text() : text, source.changed === "unknown" || dirtyNow.current ? [] : source.changed);
      return;
    }
    if (dirtyNow.current) { setConflict(`${source.path} changed since you opened it`); return; }
    base.current = { text, sha256: source.sha256 };
    editor.current.load(text, source.changed === "unknown" ? [] : source.changed);
  }, [source]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    addEventListener("beforeunload", warn);
    return () => removeEventListener("beforeunload", warn);
  }, [dirty]);

  const loadTheFile = () => {
    if (!source || !editor.current) return;
    const text = source.lines.join("\n");
    base.current = { text, sha256: source.sha256 };
    editor.current.load(text, source.changed === "unknown" ? [] : source.changed);
    setDirty(false);
    setConflict(undefined);
    polled.refresh();
  };

  if (polled.error && !source) return <div class="problem" role="alert">{polled.error}</div>;
  const changed = source && source.changed !== "unknown" ? source.changed.length : 0;
  return (
    <div class="card src">
      <div class="src-hd">
        <span class="mono small">{source?.path}{dirty && <span class="unsaved" title="Not saved"> •</span>}</span>
        <span class="sp" />
        {source && <span class="faint small">{source.noReel ? "no reel to compare with"
          : source.changed === "unknown" ? "changed since its reel (that run's files were cleaned)"
          : changed ? `${changed === 1 ? "1 line" : `${changed} lines`} changed since its reel` : "as in its reel"}</span>}
        <button class="btn" disabled={!dirty || saving} title="Ctrl+S" onClick={() => void save()}>{saving ? "Saving…" : "Save"}</button>
      </div>
      {conflict && <div class="problem conflict" role="alert">
        <span>{conflict}. Your changes aren't saved.</span>
        <button class="btn" onClick={loadTheFile}>Load the file, dropping mine</button>
        <button class="btn" onClick={() => { void navigator.clipboard?.writeText(editor.current?.text() ?? ""); toast("Your text is copied."); }}>Copy mine</button>
      </div>}
      <div class="editor" ref={host} />
    </div>
  );
}

/** The reel's files with their sizes, checked against the manifest when the tab opens (decision 003). */
function Files({ workspace, name, toast }: { workspace: string; name: string; toast: (text: string) => void }) {
  const [reel, setReel] = useState<ReelView>();
  const [check, setCheck] = useState<ReelCheck | "checking">("checking");
  useEffect(() => {
    const query = `workspace=${encodeURIComponent(workspace)}&name=${encodeURIComponent(name)}`;
    fetch(`/api/reel?${query}`).then((response) => response.ok ? response.json() as Promise<ReelView> : undefined).then(setReel, () => {});
    fetch(`/api/reel/check?${query}`).then((response) => response.json() as Promise<ReelCheck>)
      .then(setCheck, () => setCheck({ errors: ["the studio doesn't answer"], differences: [] }));
  }, [workspace, name]);
  if (!reel) return null;
  const off = check === "checking" ? [] : check.differences;
  const wrong = (path: string) => off.find((line) => line.startsWith(`${path} `));
  const copy = () => navigator.clipboard?.writeText(reel.folder).then(() => toast("Copied the reel's folder."), () => toast(reel.folder));
  return (
    <div class="card filelist">
      <div class="src-hd">
        <span class="mono small clip" title={reel.folder}>{reel.folder}</span><span class="sp" />
        <button class="btn sm" onClick={copy}>Copy the folder</button>
      </div>
      <div class="checkline" role="status">
        {check === "checking" ? <span class="faint small">Checking the files against the manifest…</span>
          : check.errors.length ? <span class="why">{check.errors.join("; ")}</span>
          : off.length ? <span class="why">{off.length === 1 ? "1 file doesn't" : `${off.length} files don't`} match the manifest</span>
          : <span class="st done">Every file matches the manifest</span>}
      </div>
      {reel.files.map((file) => (
        <div class="row" key={file.path}>
          <a href={reelUrl(workspace, name, file.path)} download={file.path.split("/").at(-1)}>{file.path}</a>
          {wrong(file.path) && <span class="why">{wrong(file.path)!.slice(file.path.length + 1)}</span>}
          <span class="sp" /><span class="faint mono">{size(file.bytes)}</span>
        </div>
      ))}
      {off.filter((line) => !reel.files.some((file) => line.startsWith(`${file.path} `))).map((line) => <div class="row why" key={line}>{line}</div>)}
    </div>
  );
}

/** The reel's files to take elsewhere, and the exports written beside it (GH-186, story decision 004). */
function Share({ workspace, name, toast }: { workspace: string; name: string; toast: (text: string) => void }) {
  const [shared, setShared] = useState<ExportsView>();
  const [busy, setBusy] = useState(false);
  const load = () => fetch(`/api/exports?workspace=${encodeURIComponent(workspace)}&name=${encodeURIComponent(name)}`)
    .then((response) => response.json() as Promise<ExportsView>).then(setShared, () => toast("The studio doesn't answer."));
  useEffect(() => { void load(); }, [workspace, name]);
  // While a run makes an export, look again until it is done.
  const busyMaking = Object.keys(shared?.making ?? {}).join();
  useEffect(() => {
    if (!busyMaking) return;
    const timer = setInterval(() => void load(), 2000);
    return () => clearInterval(timer);
  }, [busyMaking]);
  const make = async (kind: Made) => {
    try {
      const { id } = await send<StartedRun>("/api/runs", { workspace, name, kind });
      setShared((now) => now && { ...now, making: { ...now.making, [kind]: id } });
    } catch (error) { toast((error as Error).message); }
  };
  /** An export a run makes in the composer image: what it is, the run making it, its file to download. */
  const made = (kind: Made, label: string, ending: string, what: string) => {
    const done = shared?.files.find(({ format }) => format === kind);
    const making = shared?.making?.[kind];
    return (
      <div class="share-row"><div class="what"><b>{label}</b>
        <span class="faint small">{making ? <>Making it: <a href={`/run/${making}`}>{making}</a></>
          : done ? <>{done.path}, {megabytes(done.bytes)}{done.older && <span class="older"> · older than the reel</span>}</>
          : `${name}.${ending} beside the reel, ${what}`}</span></div>
        {done && !making && <a class="btn sm" href={`/api/export-file?workspace=${encodeURIComponent(workspace)}&name=${encodeURIComponent(name)}&format=${kind}`} download={`${name}.${ending}`}>Download</a>}
        <button class="btn sm primary" disabled={!shared || !!making} onClick={() => make(kind)}>{done ? "Make it again" : "Make it"}</button></div>
    );
  };
  const write = async () => {
    setBusy(true);
    try { const now = await send<ExportsView>("/api/exports", { workspace, name, format: "md" }); setShared(now); toast(`Wrote ${now.files[0]?.path}`); }
    catch (error) { toast((error as Error).message); }
    setBusy(false);
  };
  const copy = (text: string, said: string) => navigator.clipboard?.writeText(text).then(() => toast(said), () => toast(text));
  const md = shared?.files.find(({ format }) => format === "md");
  const file = (path: string, label: string, what: string) => (
    <div class="share-row"><div class="what"><b>{label}</b><span class="faint small">{what}</span></div>
      <a class="btn sm" href={reelUrl(workspace, name, path)} download={`${name}${path.slice(path.lastIndexOf("."))}`}>Download</a></div>
  );
  return (
    <div class="card share">
      {file("video.mp4", "Video", "MP4, as the reel holds it")}
      {file("captions.vtt", "Captions for the web", "VTT")}
      {file("captions.srt", "Captions for video players", "SRT")}
      <div class="share-row"><div class="what"><b>Markdown for the docs</b>
        <span class="faint small">{md ? <>{md.path}, written {new Date(md.at).toLocaleString()}{md.older && <span class="older"> · older than the reel</span>}</>
          : `The video and what is said, timed, written beside the reel as ${name}.md`}</span></div>
        {md && <button class="btn sm" onClick={() => copy(md.path, `Copied ${md.path}`)}>Copy its path</button>}
        <button class="btn sm primary" disabled={busy} onClick={write}>{md ? "Write again" : "Write it"}</button></div>
      {made("gif", "GIF for a pull request", "gif", "at most 10 MB, made in the composer image")}
      {made("vertical", "Vertical reel for phones", "vertical.mp4", "1080 × 1920, following the camera, captions burned in")}
      {made("square", "Square reel for feeds", "square.mp4", "1080 × 1080, following the camera, captions burned in")}
      {shared?.chapters && <div class="share-row chapters"><div class="what"><b>Chapters for a video site</b>
        <span class="faint small">Paste them in the video's description{shared.chapters.split("\n").length < 3 ? "; most sites show chapters from three on" : ""}.</span>
        <pre class="mono">{shared.chapters}</pre></div>
        <button class="btn sm" onClick={() => copy(shared.chapters!, "Copied the chapters")}>Copy</button></div>}
      <Poster workspace={workspace} name={name} toast={toast} />
      <div class="share-row"><div class="what"><b>The reel's folder</b><span class="faint small mono">{shared?.folder}</span></div>
        <button class="btn sm" disabled={!shared} onClick={() => shared && copy(shared.folder, "Copied the folder's path")}>Copy its path</button></div>
    </div>
  );
}

/** `m-ss`, or `h-mm-ss`, of a moment in seconds: for a file name. */
const momentName = (seconds: number) => {
  const s = Math.floor(seconds), [h, m] = [Math.floor(s / 3600), Math.floor(s / 60) % 60];
  return `${h ? `${h}-${String(m).padStart(2, "0")}` : m}-${String(s % 60).padStart(2, "0")}`;
};

/** A still of the reel at the moment shown, saved as a PNG at the video's size (GH-273): grabbed from the video played. */
function Poster({ workspace, name, toast }: { workspace: string; name: string; toast: (text: string) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const save = () => {
    const shown = video.current;
    if (!shown?.videoWidth) { toast("The video isn't loaded yet."); return; }
    const canvas = document.createElement("canvas");
    [canvas.width, canvas.height] = [shown.videoWidth, shown.videoHeight];
    canvas.getContext("2d")!.drawImage(shown, 0, 0);
    const file = `${name.split("/").pop()}-${momentName(shown.currentTime)}.png`;
    canvas.toBlob((blob) => {
      if (!blob) { toast("The frame couldn't be saved."); return; }
      const link = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: file });
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
      toast(`Saved ${file}`);
    }, "image/png");
  };
  return (
    <div class="share-row poster"><div class="what"><b>A poster</b>
      <span class="faint small">Pause where the reel looks its best, then save that frame as a PNG, at the video's size.</span>
      <video ref={video} src={reelUrl(workspace, name, "video.mp4")} controls preload="metadata" muted /></div>
      <button class="btn sm primary" onClick={save}>Use this moment</button></div>
  );
}

const megabytes = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(1)} MB`;

/** Notes at moments of the reel, on its timeline, resolved when done and handed to the agent (GH-185). */
function Notes({ workspace, name, toast }: { workspace: string; name: string; toast: (text: string) => void }) {
  const query = `workspace=${encodeURIComponent(workspace)}&name=${encodeURIComponent(name)}`;
  const [notes, setNotes] = useState<NotesView>();
  const [ms, setMs] = useState(0);
  const [duration, setDuration] = useState(0);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [resolvedOpen, setResolvedOpen] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const load = () => fetch(`/api/notes?${query}`).then((response) => response.json() as Promise<NotesView>).then(setNotes, () => toast("The studio doesn't answer."));
  useEffect(() => { void load(); }, [query]);
  const seek = (to: number) => { if (video.current) { video.current.currentTime = to / 1000; setMs(to); } };
  const add = async (event: Event) => {
    event.preventDefault();
    setBusy(true);
    try { await send<NoteView>("/api/notes", { workspace, name, ms, text }); setText(""); await load(); }
    catch (error) { toast((error as Error).message); }
    setBusy(false);
  };
  const resolve = async (note: NoteView) => {
    try { await send<NoteView>("/api/notes/resolve", { workspace, name, id: note.id, resolved: !note.resolved }); await load(); }
    catch (error) { toast((error as Error).message); }
  };
  const handOver = () => notes?.request && navigator.clipboard?.writeText(notes.request)
    .then(() => toast("Copied: paste it to your agent."), () => toast(notes.request!));
  const open = notes?.notes.filter(({ resolved }) => !resolved) ?? [];
  const done = notes?.notes.filter(({ resolved }) => resolved) ?? [];
  const row = (note: NoteView) => (
    <div class={`note ${note.resolved ? "done" : ""}`} key={note.id}>
      <button class="btn sm mono" title="Play from here" onClick={() => seek(note.ms)}>{clock(note.ms)}</button>
      <div class="what">
        <span class="faint small">{note.step ? `step ${note.step.number}${note.step.comment ? ` · "${note.step.comment}"` : ""}` : "no step"}
          {note.version && notes?.version && note.version !== notes.version ? ` · written on version ${note.version}` : ""}</span>
        <span>{note.text}</span>
      </div>
      <button class="btn sm" onClick={() => resolve(note)}>{note.resolved ? "Reopen" : "Resolve"}</button>
    </div>
  );
  return (
    <div class="notes">
      <div class="card notes-player">
        <video ref={video} src={reelUrl(workspace, name, "video.mp4")} controls preload="metadata" playsInline
          onTimeUpdate={(event) => setMs(Math.round((event.target as HTMLVideoElement).currentTime * 1000))}
          onLoadedMetadata={(event) => setDuration((event.target as HTMLVideoElement).duration * 1000)} />
        {duration > 0 && <div class="note-rail" aria-label="The notes on the reel's timeline">
          <i class="head" style={{ left: `${Math.min(100, ms / duration * 100)}%` }} />
          {open.map((note) => <button key={note.id} class="mark" style={{ left: `${Math.min(100, note.ms / duration * 100)}%` }}
            title={`${clock(note.ms)}: ${note.text}`} aria-label={`Note at ${clock(note.ms)}`} onClick={() => seek(note.ms)} />)}
        </div>}
        <form class="add-note" onSubmit={add}>
          <label class="sr" for="note-text">A note at {clock(ms)}</label>
          <textarea id="note-text" class="field" rows={2} placeholder="What should change here?" value={text}
            onInput={(event) => setText((event.target as HTMLTextAreaElement).value)} />
          <button class="btn primary" disabled={busy || !text.trim()}>Add a note at {clock(ms)}</button>
        </form>
      </div>
      <div class="card notes-list">
        <div class="hd"><h2>{open.length ? `${open.length} open note${open.length === 1 ? "" : "s"}` : "No open notes"}</h2><span class="sp" />
          {notes?.request && <button class="btn sm primary" onClick={handOver}>Hand the {open.length === 1 ? "note" : `${open.length} notes`} to your agent</button>}</div>
        {open.length > 0 && <p class="faint small">Your agent changes those lines of the script and composes again; Versions compares the new reel with this one.</p>}
        {open.map(row)}
        {done.length > 0 && <details open={resolvedOpen} onToggle={(event) => setResolvedOpen((event.target as HTMLDetailsElement).open)}>
          <summary class="faint small">{done.length} resolved</summary>{done.map(row)}</details>}
      </div>
    </div>
  );
}

const clock = (ms: number) => `${Math.floor(ms / 60_000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, "0")}`;

/** The reel's versions, and one compared with the version before it that still has its files (GH-184). */
function Versions({ workspace, name }: { workspace: string; name: string }) {
  const query = `workspace=${encodeURIComponent(workspace)}&name=${encodeURIComponent(name)}`;
  const [list, setList] = useState<VersionView[]>();
  const [picked, setPicked] = useState<number>();
  const [changes, setChanges] = useState<VersionChanges | string>();
  const [side, setSide] = useState(false);
  useEffect(() => { fetch(`/api/versions?${query}`).then((response) => response.json() as Promise<VersionView[]>).then(setList, () => setList([])); }, [query]);
  const shown = list?.find(({ number }) => number === picked) ?? list?.find(({ files }) => files);
  const before = shown && list?.find(({ number, files }) => files && number < shown.number);
  useEffect(() => {
    setChanges(undefined); setSide(false);
    if (!shown || !before) return;
    fetch(`/api/versions/compare?${query}&from=${before.number}&to=${shown.number}`).then(async (response) =>
      setChanges(response.ok ? await response.json() as VersionChanges : ((await response.json()) as { error: string }).error), () => setChanges("the studio doesn't answer"));
  }, [query, shown?.number, before?.number]);
  if (!list) return null;
  if (!list.length) return <p class="faint small">No compose of this script has ended done on this computer.</p>;
  const seconds = (ms: number) => `${(Math.abs(ms) / 1000).toFixed(1)} s`;
  return (
    <div class="versions">
      <div class="card vlist">
        {list.map((version) => (
          <button key={version.number} class={`row ${version.number === shown?.number ? "on" : ""}`} disabled={!version.files}
            aria-pressed={version.number === shown?.number} onClick={() => setPicked(version.number)}>
            <b>Version {version.number}</b>{version.current && <span class="st done">in the folder</span>}
            <span class="faint small meta">{version.files ? `${length(version.ms ?? 0)} · ` : "files removed · "}{when(version.at)}</span>
          </button>
        ))}
      </div>
      {shown && <div class="card vcompare">
        <h2>Version {shown.number}{before ? `, compared with version ${before.number} (${when(before.at)})` : ""}</h2>
        {!before ? <p class="faint small">No earlier version with its files is left to compare with.</p>
          : changes === undefined ? null
          : typeof changes === "string" ? <p class="why">{changes}</p>
          : <>
            <pre class="diff">
              {changes.steps.map((step) => step.change === "added" ? <span class="ins" key={`a${step.now}`}>+ step {step.now}: "{step.comment ?? ""}"{"\n"}</span>
                : step.change === "removed" ? <span class="del" key={`r${step.before}`}>- step {step.before}: "{step.was ?? ""}"{"\n"}</span>
                : <span key={`w${step.now}`}>~ step {step.now}: "{step.was ?? ""}" became "{step.comment ?? ""}"{"\n"}</span>)}
              {!changes.steps.length && <span class="faint">The same steps, with the same comments.{"\n"}</span>}
            </pre>
            <p class="small">{Math.abs(changes.msDiff) < 50 ? "The same length" : `${seconds(changes.msDiff)} ${changes.msDiff < 0 ? "shorter" : "longer"}`}
              {changes.voice ? ` · voice ${changes.voice.before ?? "none"} → ${changes.voice.now ?? "none"}` : ""}
              {changes.sameScript ? " · composed from the same script" : ""}</p>
            <button class="btn sm" onClick={() => setSide(!side)}>{side ? "Hide the reels" : "Watch side by side"}</button>
            {side && <div class="side-by-side">
              {[before, shown].map((version) => (
                <figure key={version.number}>
                  <video src={reelUrl(workspace, name, "video.mp4", version.run)} controls preload="metadata" playsInline />
                  <figcaption class="faint small">Version {version.number}</figcaption>
                </figure>
              ))}
            </div>}
          </>}
      </div>}
    </div>
  );
}

/** Opens a script by its full path, as an agent's message names it. */
export function OpenScript({ toast }: { toast: (text: string) => void }) {
  const [path, setPath] = useState("");
  const [busy, setBusy] = useState(false);
  const open = async (event: Event) => {
    event.preventDefault();
    setBusy(true);
    try {
      const opened = await send<OpenedScript>("/api/scripts/open", { path: path.trim() });
      setPath("");
      navigate(`/reels/${opened.slug}/${opened.name}`);
    } catch (error) { toast((error as Error).message); }
    setBusy(false);
  };
  return (
    <form class="open" onSubmit={open}>
      <label class="sr" for="open-path">Open a script by its path</label>
      <input id="open-path" class="field mono" placeholder="/path/to/reels/tour.reel.ts" value={path}
        onInput={(event) => setPath((event.target as HTMLInputElement).value)} />
      <button class="btn sm" disabled={busy || !path.trim()}>Open</button>
    </form>
  );
}
