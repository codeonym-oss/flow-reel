// A reel's page (GH-155): Watch the reel, its Script (the source with the lines changed since the reel, Run again on
// save, the last runs), and its Files checked against the manifest. A script with no reel yet opens on its Script.
import { type FormEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { ArrowLeft, CalendarClock, Check, CheckCircle2, ChevronDown, Clock, Code2, Copy, Download, FileText, FolderOpen, GitCompare, Image, Layers,
  MessageSquare, Play, Radio, RefreshCw, Save, Share2, ShieldCheck, Timer } from "lucide-react";
import type { OpenedScript, ReelCheck, ReelView, SavedScript, ScriptSource, ScriptsView, ScriptView, StartedRun, ExportsView, NotesView, NoteView, VersionChanges, VersionView, WorkspaceView } from "../../src/studio/api.ts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Notice, Screen, StateBadge, WorkspaceMark, toneOf } from "@/components/studio";
import { cn } from "@/lib/utils";
import { isGoing, send, shown, size, usePolled, when } from "./data.ts";
import { type Editor, createEditor } from "./editor.ts";
import { scriptHelp } from "./language/help.ts";
import { Replay, reelUrl } from "./reel.tsx";
import { navigate } from "./route.ts";
import { checkedAt, stateOf } from "./reels.ts";

type Tab = "watch" | "notes" | "script" | "share" | "versions" | "files";
/** The exports a run makes in the composer image (GH-187, GH-294). */
type Made = "gif" | "vertical" | "square";
const TABS: Record<Tab, [string, typeof Play]> = {
  watch: ["Watch", Play], notes: ["Notes", MessageSquare], script: ["Script", Code2], share: ["Share", Share2], versions: ["Versions", Layers], files: ["Files", FolderOpen],
};

const length = (ms: number) => `${Math.floor(ms / 60_000)}:${String(Math.round(ms / 1000) % 60).padStart(2, "0")}`;

export function ReelPage({ slug, name, toast }: { slug: string; name: string; toast: (text: string) => void }) {
  const list = usePolled<WorkspaceView[]>("/api/workspaces");
  const workspace = list.data?.filter((one) => one.slug === slug).sort((a, b) => Number(a.missing) - Number(b.missing))[0];
  if (list.error && !list.data) return <Screen><Notice>{list.error}</Notice></Screen>;
  if (!list.data) return null;
  if (!workspace || workspace.missing) {
    return <Screen><Notice action={<Button size="sm" variant="outline" asChild><a href="/reels">All reels</a></Button>}>
      {workspace ? `${workspace.title}'s folder is gone: ${workspace.root}` : `There is no workspace ${slug} on this computer.`}</Notice></Screen>;
  }
  return <Page key={`${workspace.id}/${name}`} workspace={workspace} name={name} toast={toast} />;
}

/** A fact about the reel, in the header's line of facts. */
const Fact = ({ icon: Icon, children, title }: { icon: typeof Play; children: ReactNode; title?: string }) =>
  <span title={title} className="flex items-center gap-1.5 text-xs text-muted-foreground"><Icon className="size-3.5 text-ink-3" aria-hidden />{children}</span>;

function Page({ workspace, name, toast }: { workspace: WorkspaceView; name: string; toast: (text: string) => void }) {
  const view = usePolled<ScriptsView>(`/api/scripts?workspace=${workspace.id}`);
  const script = view.data?.scripts.find((one) => one.name === name);
  const [tab, setTab] = useState<Tab>();
  const [starting, setStarting] = useState(false);
  if (view.error && !view.data) return <Screen><Notice>{view.error}</Notice></Screen>;
  if (!view.data) return <Screen><Skeleton className="h-28 rounded-xl" /><Skeleton className="aspect-video max-w-4xl rounded-xl" /></Screen>;
  if (!script) return <Screen><Notice action={<Button size="sm" variant="outline" asChild><a href="/reels">All reels</a></Button>}>{workspace.title} has no script {name}.</Notice></Screen>;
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
    <Screen className="gap-5">
      <header className="flex flex-col gap-4">
        <nav aria-label="Where this reel is" className="flex items-center gap-2 text-sm text-muted-foreground">
          <a href="/reels" className="flex items-center gap-1 hover:text-foreground"><ArrowLeft className="size-3.5" />Reels</a>
          <span className="text-ink-3" aria-hidden>/</span>
          <span className="flex items-center gap-1.5"><WorkspaceMark title={workspace.title} className="size-5 text-[10px]" />{workspace.title}</span>
        </nav>
        <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
          <div className="flex min-w-0 flex-col gap-2.5">
            <h1 id="screen-title" className="truncate font-mono text-2xl font-semibold tracking-tight">{name}</h1>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              {typeof why === "object" && "failed" in why ? <a href={`/run/${last!.id}`}><StateBadge tone="fail">Last run failed</StateBadge></a>
                : typeof why === "object" ? <a href={`/run/${why.check.id}`} title={why.app}><StateBadge tone="now">App changed</StateBadge></a>
                : why === "changed" ? <StateBadge tone="now">Script changed since this reel</StateBadge>
                : why === "unchecked" ? <StateBadge tone="muted">Not checked since {checked ? when(checked) : "it was made"}</StateBadge>
                : why === "current" ? <StateBadge tone="run" title="Its script hasn't changed since the reel, and its steps worked in the app in the last 7 days">Current</StateBadge> : null}
              {script.reel ? <>
                <Fact icon={Clock}>{length(script.reel.ms)}</Fact>
                <Fact icon={CalendarClock}>made {when(script.reel.at)}</Fact>
                {checked && <Fact icon={ShieldCheck} title="The script's steps, run in the app">worked in the app {checked === script.reel.at ? "when made" : when(checked)}</Fact>}
                {lastCheck && <Fact icon={Timer} title="How long a check against the app takes">a check takes ~{lastCheck} s</Fact>}
              </> : <Badge variant="muted">no reel yet</Badge>}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {script.reel && !going && (checking ? <Button variant="outline" asChild><a href={`/run/${checking.id}`}><ShieldCheck />Watch the check</a></Button>
              : <Button variant="outline" disabled={starting} title="The script's steps in the app, with no voice or video" onClick={() => run("check")}><ShieldCheck />Check against the app</Button>)}
            {going ? <Button variant="brand" asChild><a href={`/run/${going.id}`}><Radio />Watch the run</a></Button>
              : <Button variant={script.reel && !script.reel.changed ? "outline" : "brand"} disabled={starting} onClick={() => run()}>
                <RefreshCw className={cn(starting && "animate-spin")} />{starting ? "Starting…" : script.reel ? "Recompose" : "Make the reel"}</Button>}
          </div>
        </div>
        {starting && <p className="text-xs text-muted-foreground">The first run on this computer pulls the composer's image: it can take minutes.</p>}
      </header>
      <Tabs value={shownTab} onValueChange={(one) => setTab(one as Tab)} className="gap-5">
        <div className="overflow-x-auto border-b border-border">
          <TabsList variant="line" aria-label={`${name}, its reel`} className="h-10 gap-1">
            {(Object.keys(TABS) as Tab[]).filter((one) => script.reel || one === "script").map((one) => {
              const [label, Icon] = TABS[one];
              return <TabsTrigger key={one} value={one} className="px-2.5"><Icon />{label}</TabsTrigger>;
            })}
          </TabsList>
        </div>
        <TabsContent value="watch">{shownTab === "watch" && <Replay workspace={workspace.id} name={name} />}</TabsContent>
        <TabsContent value="script"><ScriptTab id={workspace.id} script={script} toast={toast} refresh={view.refresh} /></TabsContent>
        <TabsContent value="notes">{shownTab === "notes" && <Notes key={script.reel?.at} workspace={workspace.id} name={name} toast={toast} />}</TabsContent>
        <TabsContent value="share">{shownTab === "share" && <Share key={script.reel?.at} workspace={workspace.id} name={name} toast={toast} />}</TabsContent>
        <TabsContent value="versions">{shownTab === "versions" && <Versions key={script.reel?.at} workspace={workspace.id} name={name} />}</TabsContent>
        <TabsContent value="files">{shownTab === "files" && <Files workspace={workspace.id} name={name} toast={toast} />}</TabsContent>
      </Tabs>
    </Screen>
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
    <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
      <Source id={id} name={script.name} toast={toast} />
      <div className="flex flex-col gap-4 xl:sticky xl:top-4">
        <Card className="gap-3 p-4">
          <div className="flex items-start justify-between gap-3">
            <label htmlFor="onsave" className="text-sm font-medium">Run again on save</label>
            <Switch id="onsave" checked={script.onSave} onCheckedChange={() => void flip()} />
          </div>
          <p className="text-xs leading-relaxed text-muted-foreground">{script.onSave
            ? `On. Saving ${script.path} starts a run; if one is going on, the new one waits for it.`
            : "Off. When on, every save of this file repeats the script's real actions in your app."}</p>
          {script.onSaveFailed && <p className="text-xs text-fail">The last one couldn't start: {script.onSaveFailed}</p>}
        </Card>
        {script.runs.length > 0 && <Card className="gap-0 py-0">
          <h3 className="border-b border-border px-4 py-2.5 eyebrow">Last runs</h3>
          <ul className="flex flex-col p-1">
            {script.runs.map((one) => (
              <li key={one.id}>
                <a href={`/run/${one.id}`} className="flex items-center justify-between gap-2 rounded-md px-3 py-2 hover:bg-accent">
                  <StateBadge tone={toneOf(shown(one))} className="font-mono">{one.id}</StateBadge>
                  <span className="font-mono text-2xs text-muted-foreground">{when(one.startedAt)}</span>
                </a>
              </li>
            ))}
          </ul>
        </Card>}
      </div>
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

  const changed = source && source.changed !== "unknown" ? source.changed.length : 0;
  return (
    <Card className="min-w-0 gap-0 overflow-hidden py-0">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-border bg-muted/30 px-4 py-2">
        <FileText className="size-4 text-ink-3" aria-hidden />
        <span className="truncate font-mono text-xs">{source?.path}</span>
        {dirty && <Badge variant="now" title="Not saved">unsaved</Badge>}
        <span className="ml-auto text-xs text-muted-foreground">{source && (source.noReel ? "no reel to compare with"
          : source.changed === "unknown" ? "changed since its reel (that run's files were cleaned)"
          : changed ? `${changed === 1 ? "1 line" : `${changed} lines`} changed since its reel` : "as in its reel")}</span>
        <Button size="sm" variant={dirty ? "brand" : "outline"} disabled={!dirty || saving} title="Ctrl+S" onClick={() => void save()}><Save />{saving ? "Saving…" : "Save"}</Button>
      </div>
      {polled.error && !source && <Notice className="m-3">{polled.error}</Notice>}
      {conflict && <Notice className="m-3" action={<>
        <Button size="sm" variant="outline" onClick={loadTheFile}>Load the file, dropping mine</Button>
        <Button size="sm" variant="outline" onClick={() => { void navigator.clipboard?.writeText(editor.current?.text() ?? ""); toast("Your text is copied."); }}><Copy />Copy mine</Button>
      </>}>{conflict}. Your changes aren't saved.</Notice>}
      <div className="editor min-h-[420px]" ref={host} />
    </Card>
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
  if (!reel) return <Skeleton className="h-64 rounded-xl" />;
  const off = check === "checking" ? [] : check.differences;
  const wrong = (path: string) => off.find((line) => line.startsWith(`${path} `));
  const copy = () => navigator.clipboard?.writeText(reel.folder).then(() => toast("Copied the reel's folder."), () => toast(reel.folder));
  return (
    <Card className="max-w-4xl gap-0 overflow-hidden py-0">
      <div className="flex items-center gap-3 border-b border-border bg-muted/30 px-4 py-2.5">
        <FolderOpen className="size-4 shrink-0 text-ink-3" aria-hidden />
        <span className="truncate font-mono text-xs" title={reel.folder}>{reel.folder}</span>
        <Button size="sm" variant="ghost" className="ml-auto" onClick={copy}><Copy />Copy the folder</Button>
      </div>
      <div role="status" className="border-b border-border px-4 py-2.5 text-sm">
        {check === "checking" ? <span className="text-muted-foreground">Checking the files against the manifest…</span>
          : check.errors.length ? <span className="text-fail">{check.errors.join("; ")}</span>
          : off.length ? <span className="text-fail">{off.length === 1 ? "1 file doesn't" : `${off.length} files don't`} match the manifest</span>
          : <span className="flex items-center gap-2 text-run-ink"><CheckCircle2 className="size-4" />Every file matches the manifest</span>}
      </div>
      <ul className="divide-y divide-border">
        {reel.files.map((file) => (
          <li key={file.path} className="flex items-center gap-3 px-4 py-2">
            <a className="truncate font-mono text-xs hover:underline" href={reelUrl(workspace, name, file.path)} download={file.path.split("/").at(-1)}>{file.path}</a>
            {wrong(file.path) && <span className="truncate text-xs text-fail">{wrong(file.path)!.slice(file.path.length + 1)}</span>}
            <span className="ml-auto shrink-0 font-mono text-2xs text-muted-foreground tabular">{size(file.bytes)}</span>
          </li>
        ))}
        {off.filter((line) => !reel.files.some((file) => line.startsWith(`${file.path} `))).map((line) => <li key={line} className="px-4 py-2 font-mono text-xs text-fail">{line}</li>)}
      </ul>
    </Card>
  );
}

/** One thing to take from the reel: what it is, what it holds, its actions. */
function ShareRow({ icon: Icon, title, children, actions }: { icon: typeof Play; title: string; children: ReactNode; actions: ReactNode }) {
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3.5">
      <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-border bg-raised text-ink-2"><Icon className="size-4" aria-hidden /></span>
      <div className="flex min-w-0 flex-1 basis-56 flex-col gap-0.5">
        <span className="text-sm font-medium">{title}</span>
        <span className="text-xs text-muted-foreground [overflow-wrap:anywhere]">{children}</span>
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>
    </li>
  );
}
const Older = () => <Badge variant="now" className="ml-1.5">older than the reel</Badge>;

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
  const made = (kind: Made, icon: typeof Play, label: string, ending: string, what: string) => {
    const done = shared?.files.find(({ format }) => format === kind);
    const making = shared?.making?.[kind];
    return (
      <ShareRow icon={icon} title={label} actions={<>
        {done && !making && <Button size="sm" variant="outline" asChild>
          <a href={`/api/export-file?workspace=${encodeURIComponent(workspace)}&name=${encodeURIComponent(name)}&format=${kind}`} download={`${name}.${ending}`}><Download />Download</a></Button>}
        <Button size="sm" variant={done ? "ghost" : "brand"} disabled={!shared || !!making} onClick={() => make(kind)}>
          {making ? <RefreshCw className="animate-spin" /> : null}{making ? "Making…" : done ? "Make it again" : "Make it"}</Button>
      </>}>
        {making ? <>Making it: <a className="font-mono underline" href={`/run/${making}`}>{making}</a></>
          : done ? <><span className="font-mono">{done.path}</span>, {megabytes(done.bytes)}{done.older && <Older />}</>
          : `${name}.${ending} beside the reel, ${what}`}
      </ShareRow>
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
  const file = (path: string, icon: typeof Play, label: string, what: string) => (
    <ShareRow icon={icon} title={label} actions={<Button size="sm" variant="outline" asChild>
      <a href={reelUrl(workspace, name, path)} download={`${name}${path.slice(path.lastIndexOf("."))}`}><Download />Download</a></Button>}>{what}</ShareRow>
  );
  return (
    <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_420px]">
      <div className="flex flex-col gap-4">
        <Card className="gap-0 py-0">
          <h3 className="border-b border-border px-4 py-2.5 eyebrow">The reel's files</h3>
          <ul className="divide-y divide-border">
            {file("video.mp4", Play, "Video", "MP4, as the reel holds it")}
            {file("captions.vtt", FileText, "Captions for the web", "VTT")}
            {file("captions.srt", FileText, "Captions for video players", "SRT")}
            <ShareRow icon={FileText} title="Markdown for the docs" actions={<>
              {md && <Button size="sm" variant="ghost" onClick={() => copy(md.path, `Copied ${md.path}`)}><Copy />Copy its path</Button>}
              <Button size="sm" variant={md ? "outline" : "brand"} disabled={busy} onClick={write}>{md ? "Write again" : "Write it"}</Button>
            </>}>
              {md ? <><span className="font-mono">{md.path}</span>, written {new Date(md.at).toLocaleString()}{md.older && <Older />}</>
                : `The video and what is said, timed, written beside the reel as ${name}.md`}
            </ShareRow>
          </ul>
        </Card>
        <Card className="gap-0 py-0">
          <h3 className="border-b border-border px-4 py-2.5 eyebrow">Made in the composer image</h3>
          <ul className="divide-y divide-border">
            {made("gif", Image, "GIF for a pull request", "gif", "at most 10 MB, made in the composer image")}
            {made("vertical", Layers, "Vertical reel for phones", "vertical.mp4", "1080 × 1920, following the camera, captions burned in")}
            {made("square", Layers, "Square reel for feeds", "square.mp4", "1080 × 1080, following the camera, captions burned in")}
          </ul>
        </Card>
        <Card className="gap-0 py-0">
          <ul className="divide-y divide-border">
            {shared?.chapters && <li className="flex flex-col gap-3 px-4 py-3.5">
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="text-sm font-medium">Chapters for a video site</span>
                  <span className="text-xs text-muted-foreground">Paste them in the video's description{shared.chapters.split("\n").length < 3 ? "; most sites show chapters from three on" : ""}.</span>
                </div>
                <Button size="sm" variant="outline" onClick={() => copy(shared.chapters!, "Copied the chapters")}><Copy />Copy</Button>
              </div>
              <pre className="overflow-x-auto rounded-lg bg-muted/50 p-3 font-mono text-xs leading-relaxed">{shared.chapters}</pre>
            </li>}
            <ShareRow icon={FolderOpen} title="The reel's folder" actions={
              <Button size="sm" variant="outline" disabled={!shared} onClick={() => shared && copy(shared.folder, "Copied the folder's path")}><Copy />Copy its path</Button>}>
              <span className="font-mono">{shared?.folder}</span>
            </ShareRow>
          </ul>
        </Card>
      </div>
      <Poster workspace={workspace} name={name} toast={toast} />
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
    <Card className="gap-3 p-4 xl:sticky xl:top-4">
      <div className="flex flex-col gap-0.5">
        <span className="flex items-center gap-2 text-sm font-medium"><Image className="size-4 text-ink-3" aria-hidden />A poster</span>
        <span className="text-xs text-muted-foreground">Pause where the reel looks its best, then save that frame as a PNG, at the video's size.</span>
      </div>
      <div className="frame"><video ref={video} src={reelUrl(workspace, name, "video.mp4")} controls preload="metadata" muted /></div>
      <Button variant="brand" onClick={save}><Download />Use this moment</Button>
    </Card>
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
  const video = useRef<HTMLVideoElement>(null);
  const load = () => fetch(`/api/notes?${query}`).then((response) => response.json() as Promise<NotesView>).then(setNotes, () => toast("The studio doesn't answer."));
  useEffect(() => { void load(); }, [query]);
  const seek = (to: number) => { if (video.current) { video.current.currentTime = to / 1000; setMs(to); } };
  const add = async (event: FormEvent) => {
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
    <li key={note.id} className={cn("flex items-start gap-3 px-4 py-3", note.resolved && "opacity-60")}>
      <Button size="xs" variant="outline" className="font-mono tabular" title="Play from here" onClick={() => seek(note.ms)}>{clock(note.ms)}</Button>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <span className={cn("text-sm [overflow-wrap:anywhere]", note.resolved && "line-through")}>{note.text}</span>
        <span className="truncate text-2xs text-muted-foreground">{note.step ? `step ${note.step.number}${note.step.comment ? ` · "${note.step.comment}"` : ""}` : "no step"}
          {note.version && notes?.version && note.version !== notes.version ? ` · written on version ${note.version}` : ""}</span>
      </div>
      <Button size="xs" variant="ghost" onClick={() => resolve(note)}>{note.resolved ? "Reopen" : <><Check />Resolve</>}</Button>
    </li>
  );
  return (
    <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_420px]">
      <Card className="gap-3 p-3">
        <div className="frame">
          <video ref={video} src={reelUrl(workspace, name, "video.mp4")} controls preload="metadata" playsInline
            onTimeUpdate={(event) => setMs(Math.round(event.currentTarget.currentTime * 1000))}
            onLoadedMetadata={(event) => setDuration(event.currentTarget.duration * 1000)} />
        </div>
        {duration > 0 && <div className="relative mx-1 h-6" aria-label="The notes on the reel's timeline">
          <div className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-rule" />
          <i className="absolute top-0 bottom-0 w-px bg-now" style={{ left: `${Math.min(100, ms / duration * 100)}%` }} />
          {open.map((note) => <button key={note.id} style={{ left: `${Math.min(100, note.ms / duration * 100)}%` }}
            className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rotate-45 rounded-[2px] bg-you ring-2 ring-card transition-transform hover:scale-125"
            title={`${clock(note.ms)}: ${note.text}`} aria-label={`Note at ${clock(note.ms)}`} onClick={() => seek(note.ms)} />)}
        </div>}
        <form className="flex flex-col gap-2" onSubmit={add}>
          <label className="sr-only" htmlFor="note-text">A note at {clock(ms)}</label>
          <Textarea id="note-text" rows={2} placeholder="What should change here?" value={text} onChange={(event) => setText(event.target.value)} />
          <Button type="submit" variant="brand" className="self-end" disabled={busy || !text.trim()}><MessageSquare />Add a note at {clock(ms)}</Button>
        </form>
      </Card>
      <Card className="gap-0 py-0">
        <div className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-3">
          <h2 className="text-sm font-semibold">{open.length ? `${open.length} open note${open.length === 1 ? "" : "s"}` : "No open notes"}</h2>
          {notes?.request && <Button size="sm" variant="brand" className="ml-auto" onClick={handOver}><Copy />Hand the {open.length === 1 ? "note" : `${open.length} notes`} to your agent</Button>}
        </div>
        {open.length > 0 && <p className="border-b border-border px-4 py-2.5 text-xs text-muted-foreground">Your agent changes those lines of the script and composes again; Versions compares the new reel with this one.</p>}
        {!open.length && <p className="px-4 py-8 text-center text-sm text-muted-foreground">Pause on a moment and write what should change there.</p>}
        <ul className="divide-y divide-border">{open.map(row)}</ul>
        {done.length > 0 && <Collapsible className="group/done border-t border-border">
          <CollapsibleTrigger className="flex w-full items-center gap-2 px-4 py-2.5 text-xs text-muted-foreground hover:text-foreground">
            {done.length} resolved<ChevronDown className="size-3.5 transition-transform group-data-[state=open]/done:rotate-180" />
          </CollapsibleTrigger>
          <CollapsibleContent><ul className="divide-y divide-border border-t border-border">{done.map(row)}</ul></CollapsibleContent>
        </Collapsible>}
      </Card>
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
  if (!list) return <Skeleton className="h-64 rounded-xl" />;
  if (!list.length) return <p className="text-sm text-muted-foreground">No compose of this script has ended done on this computer.</p>;
  const seconds = (ms: number) => `${(Math.abs(ms) / 1000).toFixed(1)} s`;
  return (
    <div className="grid items-start gap-4 lg:grid-cols-[280px_minmax(0,1fr)]">
      <Card className="gap-0 p-1">
        {list.map((version) => (
          <button key={version.number} disabled={!version.files} aria-pressed={version.number === shown?.number} onClick={() => setPicked(version.number)}
            className="flex flex-col gap-0.5 rounded-md px-3 py-2 text-left hover:bg-accent disabled:cursor-not-allowed disabled:opacity-50 aria-pressed:bg-accent aria-pressed:text-foreground">
            <span className="flex items-center gap-2 text-sm font-medium">Version {version.number}{version.current && <Badge variant="run">in the folder</Badge>}</span>
            <span className="font-mono text-2xs text-muted-foreground">{version.files ? `${length(version.ms ?? 0)} · ` : "files removed · "}{when(version.at)}</span>
          </button>
        ))}
      </Card>
      {shown && <Card className="min-w-0 gap-4 p-4">
        <h2 className="flex items-center gap-2 text-sm font-semibold"><GitCompare className="size-4 text-ink-3" aria-hidden />
          Version {shown.number}{before ? `, compared with version ${before.number} (${when(before.at)})` : ""}</h2>
        {!before ? <p className="text-sm text-muted-foreground">No earlier version with its files is left to compare with.</p>
          : changes === undefined ? <Skeleton className="h-24" />
          : typeof changes === "string" ? <Notice>{changes}</Notice>
          : <>
            <pre className="overflow-x-auto rounded-lg border border-border bg-muted/40 py-1.5 font-mono text-xs leading-6">
              {changes.steps.map((step) => step.change === "added" ? <span className="block bg-run-soft px-3 text-run-ink" key={`a${step.now}`}>+ step {step.now}: "{step.comment ?? ""}"</span>
                : step.change === "removed" ? <span className="block bg-fail-soft px-3 text-fail" key={`r${step.before}`}>- step {step.before}: "{step.was ?? ""}"</span>
                : <span className="block px-3" key={`w${step.now}`}>~ step {step.now}: "{step.was ?? ""}" became "{step.comment ?? ""}"</span>)}
              {!changes.steps.length && <span className="block px-3 text-muted-foreground">The same steps, with the same comments.</span>}
            </pre>
            <p className="text-sm">{Math.abs(changes.msDiff) < 50 ? "The same length" : `${seconds(changes.msDiff)} ${changes.msDiff < 0 ? "shorter" : "longer"}`}
              {changes.voice ? ` · voice ${changes.voice.before ?? "none"} → ${changes.voice.now ?? "none"}` : ""}
              {changes.sameScript ? " · composed from the same script" : ""}</p>
            <Button size="sm" variant="outline" className="self-start" onClick={() => setSide(!side)}>{side ? "Hide the reels" : "Watch side by side"}</Button>
            {side && <div className="grid gap-3 md:grid-cols-2">
              {[before, shown].map((version) => (
                <figure key={version.number} className="flex flex-col gap-1.5">
                  <div className="frame"><video src={reelUrl(workspace, name, "video.mp4", version.run)} controls preload="metadata" playsInline /></div>
                  <figcaption className="text-xs text-muted-foreground">Version {version.number}</figcaption>
                </figure>
              ))}
            </div>}
          </>}
      </Card>}
    </div>
  );
}

/** Opens a script by its full path, as an agent's message names it. */
export function OpenScript({ toast }: { toast: (text: string) => void }) {
  const [path, setPath] = useState("");
  const [busy, setBusy] = useState(false);
  const open = async (event: FormEvent) => {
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
    <form className="flex items-center gap-1.5" onSubmit={open}>
      <label className="sr-only" htmlFor="open-path">Open a script by its path</label>
      <Input id="open-path" className="h-8 w-64 font-mono text-xs" placeholder="/path/to/reels/tour.reel.ts" value={path} onChange={(event) => setPath(event.target.value)} />
      <Button type="submit" variant="outline" disabled={busy || !path.trim()}>Open</Button>
    </form>
  );
}
