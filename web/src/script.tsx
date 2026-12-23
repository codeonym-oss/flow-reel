// A reel's page (GH-155): Watch the reel with its transcript and its notes, its Script (the source with the lines changed
// since the reel, Run again on save), its Runs, its Versions, what to Share, and its Files checked against the manifest. A
// script with no reel yet opens on its Script. The address keeps the tab.
import { type ReactNode, useEffect, useRef, useState } from "react";
import { CheckCircle2, Copy, Download, FileText, FolderOpen, Image, Play, Radio, RefreshCw, Save, ShieldCheck, Smartphone, Square } from "lucide-react";
import type { ReelCheck, ReelView, SavedScript, ScriptSource, ScriptsView, ScriptView, StartedRun, ExportsView, VersionChanges, VersionView, WorkspaceView } from "../../src/studio/api.ts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Notice, PageHeader, Screen, Section, StateBadge } from "@/components/studio";
import { cn } from "@/lib/utils";
import { length, nameOf, plural, send, size, usePolled, when } from "./data.ts";
import { type Editor, createEditor } from "./editor.ts";
import { scriptHelp } from "./language/help.ts";
import { reelUrl } from "./picture.tsx";
import { Replay } from "./reel.tsx";
import { type ReelItem, checkedAt, stateOf } from "./reels.ts";
import { useStanding } from "./reels.tsx";
import { useSearch } from "./route.ts";
import { RunTable } from "./runs.tsx";
import { useStudio } from "./studio-data.tsx";

type Toast = (text: string) => void;
/** The exports a run makes in the composer image (GH-187, GH-294). */
type Made = "gif" | "vertical" | "square";
const TABS = { watch: "Watch", script: "Script", runs: "Runs", versions: "Versions", share: "Share", files: "Files" };
type Tab = keyof typeof TABS;
/** The tabs a script has before it has a reel. */
const BEFORE: Tab[] = ["script", "runs"];

const AllReels = () => <Button size="sm" variant="outline" asChild><a href="/reels">All reels</a></Button>;

export function ReelPage({ slug, name }: { slug: string; name: string }) {
  const { everyWorkspace, ready, error } = useStudio();
  const workspace = everyWorkspace.filter((one) => one.slug === slug).sort((a, b) => Number(a.missing) - Number(b.missing))[0];
  if (!ready) return error ? <Screen><Notice>{error}</Notice></Screen> : null;
  if (!workspace || workspace.missing) {
    return <Screen><Notice action={<AllReels />}>{workspace ? `${workspace.title}'s folder is gone: ${workspace.root}` : `There is no workspace ${slug} on this computer.`}</Notice></Screen>;
  }
  return <Loaded key={`${workspace.id}/${name}`} workspace={workspace} name={name} />;
}

function Loaded({ workspace, name }: { workspace: WorkspaceView; name: string }) {
  const view = usePolled<ScriptsView>(`/api/scripts?workspace=${workspace.id}`);
  const script = view.data?.scripts.find((one) => one.name === name);
  if (view.error && !view.data) return <Screen><Notice>{view.error}</Notice></Screen>;
  if (!view.data) return <Screen><Skeleton className="h-16 w-96 max-w-full" /><Skeleton className="aspect-video max-w-4xl rounded-2xl" /></Screen>;
  if (!script) return <Screen><Notice action={<AllReels />}>{workspace.title} has no script {name}.</Notice></Screen>;
  return <Page item={{ workspace: view.data.workspace, script, why: stateOf(script) }} refresh={view.refresh} />;
}

function Page({ item, refresh }: { item: ReelItem; refresh: () => void }) {
  const { everyRun, start, starting, toast } = useStudio();
  const { workspace, script } = item, { name, reel } = script, { title, folder } = nameOf(name);
  const [search, set] = useSearch();
  const asked = search.get("tab") as Tab | null;
  const tab: Tab = asked && asked in TABS && (reel || BEFORE.includes(asked)) ? asked : reel ? "watch" : "script";
  // The editor stays once it is opened: what is typed there isn't lost by looking at another tab.
  const [edited, setEdited] = useState(tab === "script");
  useEffect(() => { if (tab === "script") setEdited(true); }, [tab]);
  const standing = useStanding(item), checked = checkedAt(script);
  const runs = everyRun.filter((run) => run.workspace === workspace.id && run.script === name);
  const go = async (kind?: "check") => { await start([item], kind); refresh(); };
  const facts = reel && [length(reel.ms), plural(reel.steps, "step"), `made ${when(reel.at)}`, checked && checked !== reel.at && `worked in the app ${when(checked)}`].filter(Boolean).join(" · ");
  return (
    <Screen className="gap-5">
      <PageHeader title={title} note={folder && `in ${folder}`}
        eyebrow={<><a href="/reels" className="hover:text-foreground">Reels</a><span className="text-ink-3" aria-hidden>/</span><span className="truncate">{workspace.title}</span></>}
        actions={<>
          {reel && !standing.going && <Button variant="outline" disabled={starting} title="The script's steps in the app, with no voice or video" onClick={() => void go("check")}><ShieldCheck />Check</Button>}
          {standing.going ? <Button asChild><a href={`/run/${standing.run!.id}`}><Radio />Watch the run</a></Button>
            : <Button variant={reel && !reel.changed ? "outline" : "default"} disabled={starting} onClick={() => void go()}><RefreshCw className={cn(starting && "animate-spin")} />{starting ? "Starting…" : reel ? "Recompose" : "Make the reel"}</Button>}
        </>}>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <StateBadge tone={standing.tone}>{standing.text}</StateBadge>
          {facts && <span className="text-[0.8125rem] text-muted-foreground tabular">{facts}</span>}
        </div>
      </PageHeader>
      {standing.detail && <Notice tone={standing.tone === "fail" ? "fail" : "now"} action={<Button size="sm" variant="outline" asChild><a href={`/run/${standing.run!.id}`}>See why</a></Button>}>{standing.detail}</Notice>}
      {starting && <p className="text-[0.8125rem] text-muted-foreground">The first run on this computer pulls the composer's image: it can take minutes.</p>}
      <Tabs value={tab} onValueChange={(one) => set({ tab: one === (reel ? "watch" : "script") ? undefined : one, side: undefined, at: undefined })} className="gap-6">
        <div className="overflow-x-auto border-b border-border no-scrollbar">
          <TabsList variant="line" aria-label={`${name}, its reel`} className="-ml-2.5 h-10 gap-1">
            {(Object.keys(TABS) as Tab[]).filter((one) => reel || BEFORE.includes(one)).map((one) =>
              <TabsTrigger key={one} value={one} className="px-2.5">{TABS[one]}{one === "runs" && runs.length > 0 && <span className="text-xs text-ink-3 tabular">{runs.length}</span>}</TabsTrigger>)}
          </TabsList>
        </div>
        <TabsContent value="watch"><Replay key={reel?.at} workspace={workspace.id} name={name} /></TabsContent>
        <TabsContent value="script" forceMount={edited || undefined} className="data-[state=inactive]:hidden"><ScriptTab id={workspace.id} script={script} toast={toast} refresh={refresh} /></TabsContent>
        <TabsContent value="runs">{runs.length ? <RunTable runs={runs} named={false} /> : <p className="py-16 text-center text-muted-foreground">It hasn't run yet</p>}</TabsContent>
        <TabsContent value="versions"><Versions key={reel?.at} workspace={workspace.id} name={name} /></TabsContent>
        <TabsContent value="share"><Share key={reel?.at} workspace={workspace.id} name={name} toast={toast} /></TabsContent>
        <TabsContent value="files"><Files workspace={workspace.id} name={name} toast={toast} /></TabsContent>
      </Tabs>
    </Screen>
  );
}

function ScriptTab({ id, script, toast, refresh }: { id: string; script: ScriptView; toast: Toast; refresh: () => void }) {
  const flip = async () => {
    try {
      const { on } = await send<{ on: boolean }>("/api/on-save", { workspace: id, name: script.name, on: !script.onSave });
      if (on) toast(`Run again on save is on for ${script.path}.`);
      refresh();
    } catch (error) { toast((error as Error).message); }
  };
  return (
    <div className="flex flex-col gap-4">
      <Source id={id} name={script.name} toast={toast} />
      <div className="panel flex items-center gap-6 px-5 py-4">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <label htmlFor="onsave" className="font-medium">Run again on save</label>
          <p className="text-[0.8125rem] text-muted-foreground">{script.onSave
            ? `Saving ${script.path} starts a run; if one is going on, the new one waits for it.`
            : "Every save of this file would repeat the script's real actions in your app."}</p>
          {script.onSaveFailed && <p className="text-[0.8125rem] text-fail">The last one couldn't start: {script.onSaveFailed}</p>}
        </div>
        <Switch id="onsave" checked={script.onSave} onCheckedChange={() => void flip()} />
      </div>
    </div>
  );
}

function Source({ id, name, toast }: { id: string; name: string; toast: Toast }) {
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
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-border px-4 py-2">
        <FileText className="size-4 text-ink-3" aria-hidden />
        <span className="truncate font-mono text-xs">{source?.path}</span>
        {dirty && <Badge variant="now" title="Not saved">unsaved</Badge>}
        <span className="ml-auto text-xs text-muted-foreground">{source && (source.noReel ? "no reel to compare with"
          : source.changed === "unknown" ? "changed since its reel (that run's files were cleaned)"
          : changed ? `${changed === 1 ? "1 line" : `${changed} lines`} changed since its reel` : "as in its reel")}</span>
        <Button size="sm" variant={dirty ? "default" : "outline"} disabled={!dirty || saving} title="Ctrl+S" onClick={() => void save()}><Save />{saving ? "Saving…" : "Save"}</Button>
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
function Files({ workspace, name, toast }: { workspace: string; name: string; toast: Toast }) {
  const [reel, setReel] = useState<ReelView>();
  const [check, setCheck] = useState<ReelCheck | "checking">("checking");
  useEffect(() => {
    const query = `workspace=${encodeURIComponent(workspace)}&name=${encodeURIComponent(name)}`;
    fetch(`/api/reel?${query}`).then((response) => response.ok ? response.json() as Promise<ReelView> : undefined).then(setReel, () => {});
    fetch(`/api/reel/check?${query}`).then((response) => response.json() as Promise<ReelCheck>)
      .then(setCheck, () => setCheck({ errors: ["the studio doesn't answer"], differences: [] }));
  }, [workspace, name]);
  if (!reel) return <Skeleton className="h-64 rounded-2xl" />;
  const off = check === "checking" ? [] : check.differences;
  const wrong = (path: string) => off.find((line) => line.startsWith(`${path} `));
  const copy = () => navigator.clipboard?.writeText(reel.folder).then(() => toast("Copied the reel's folder."), () => toast(reel.folder));
  return (
    <Card className="gap-0 overflow-hidden py-0">
      <div className="flex items-center gap-3 border-b border-border px-4 py-2.5">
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
            <span className="ml-auto shrink-0 text-xs text-muted-foreground tabular">{size(file.bytes)}</span>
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
    <li className="flex flex-wrap items-center gap-x-4 gap-y-3 px-5 py-4">
      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-raised text-ink-2"><Icon className="size-4" aria-hidden /></span>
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
function Share({ workspace, name, toast }: { workspace: string; name: string; toast: Toast }) {
  const { title } = nameOf(name);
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
          <a href={`/api/export-file?workspace=${encodeURIComponent(workspace)}&name=${encodeURIComponent(name)}&format=${kind}`} download={`${title}.${ending}`}><Download />Download</a></Button>}
        <Button size="sm" variant={done ? "ghost" : "default"} disabled={!shared || !!making} onClick={() => make(kind)}>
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
      <a href={reelUrl(workspace, name, path)} download={`${title}${path.slice(path.lastIndexOf("."))}`}><Download />Download</a></Button>}>{what}</ShareRow>
  );
  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_420px]">
      <div className="flex flex-col gap-8">
        <Section title="Take it as it is"><Card className="gap-0 py-0">
          <ul className="divide-y divide-border">
            {file("video.mp4", Play, "Video", "MP4, as the reel holds it")}
            {file("captions.vtt", FileText, "Captions for the web", "VTT")}
            {file("captions.srt", FileText, "Captions for video players", "SRT")}
            <ShareRow icon={FileText} title="Markdown for the docs" actions={<>
              {md && <Button size="sm" variant="ghost" onClick={() => copy(md.path, `Copied ${md.path}`)}><Copy />Copy its path</Button>}
              <Button size="sm" variant={md ? "outline" : "default"} disabled={busy} onClick={write}>{md ? "Write again" : "Write it"}</Button>
            </>}>
              {md ? <><span className="font-mono">{md.path}</span>, written {new Date(md.at).toLocaleString()}{md.older && <Older />}</>
                : `The video and what is said, timed, written beside the reel as ${name}.md`}
            </ShareRow>
          </ul>
        </Card></Section>
        <Section title="Make another shape"><Card className="gap-0 py-0">
          <ul className="divide-y divide-border">
            {made("gif", Image, "GIF for a pull request", "gif", "at most 10 MB")}
            {made("vertical", Smartphone, "Vertical reel for phones", "vertical.mp4", "1080 × 1920, following the camera, captions burned in")}
            {made("square", Square, "Square reel for feeds", "square.mp4", "1080 × 1080, following the camera, captions burned in")}
          </ul>
        </Card></Section>
        <Section title="For its page"><Card className="gap-0 py-0">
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
        </Card></Section>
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
function Poster({ workspace, name, toast }: { workspace: string; name: string; toast: Toast }) {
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
    <Card className="gap-3 p-4 xl:sticky xl:top-6">
      <div className="flex flex-col gap-0.5">
        <span className="title text-base">Poster</span>
        <span className="text-xs text-muted-foreground">Pause where the reel looks its best, then save that frame as a PNG, at the video's size.</span>
      </div>
      <div className="frame"><video ref={video} src={reelUrl(workspace, name, "video.mp4")} controls preload="metadata" muted /></div>
      <Button onClick={save}><Download />Use this moment</Button>
    </Card>
  );
}

const megabytes = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(1)} MB`;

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
  if (!list) return <Skeleton className="h-64 rounded-2xl" />;
  if (!list.length) return <p className="text-sm text-muted-foreground">No compose of this script has ended done on this computer.</p>;
  const seconds = (ms: number) => `${(Math.abs(ms) / 1000).toFixed(1)} s`;
  return (
    <div className="grid items-start gap-4 lg:grid-cols-[280px_minmax(0,1fr)]">
      <Card className="gap-0 p-1.5">
        {list.map((version) => (
          <button key={version.number} disabled={!version.files} aria-pressed={version.number === shown?.number} onClick={() => setPicked(version.number)}
            className="flex flex-col gap-0.5 rounded-lg px-3 py-2.5 text-left hover:bg-accent disabled:cursor-not-allowed disabled:opacity-50 aria-pressed:bg-accent aria-pressed:text-foreground">
            <span className="flex items-center gap-2 text-sm font-medium">Version {version.number}{version.current && <Badge variant="run">in the folder</Badge>}</span>
            <span className="text-xs text-muted-foreground tabular">{version.files ? `${length(version.ms ?? 0)} · ` : "files removed · "}{when(version.at)}</span>
          </button>
        ))}
      </Card>
      {shown && <Card className="min-w-0 gap-4 p-5">
        <h2 className="title text-base">
          Version {shown.number}{before ? `, compared with version ${before.number} (${when(before.at)})` : ""}</h2>
        {!before ? <p className="text-sm text-muted-foreground">No earlier version with its files is left to compare with.</p>
          : changes === undefined ? <Skeleton className="h-24" />
          : typeof changes === "string" ? <Notice>{changes}</Notice>
          : <>
            <pre className="overflow-x-auto rounded-lg bg-muted/50 py-1.5 font-mono text-xs leading-6">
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
