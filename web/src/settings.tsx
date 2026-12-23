// The Settings page (GH-209), a part at a time, each at its address (/settings/keys): what `flow-reel config` and `flow-reel key` do, as controls grouped by what they change,
// and a voice tried on one line. A card's changes wait in a draft until they are saved or discarded. A key is typed into a
// hidden field, sent once to be saved, and the field is emptied; no answer ever holds a key's value.
import { type ReactNode, useEffect, useState, useSyncExternalStore } from "react";
import type { LucideIcon } from "lucide-react";
import { Brush, Clock, KeyRound, ListTree, Mic, Play, RotateCcw, ShieldCheck, Trash2, Undo2 } from "lucide-react";
import type { ChangedSetting, KeyView, SettingsView, TriedVoice } from "../../src/studio/api.ts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select as Choose, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Notice, PageHeader, Screen } from "@/components/studio";
import { SearchBox, Segments } from "@/components/filters";
import { cn } from "@/lib/utils";
import { send, usePolled } from "./data.ts";
import { useProject } from "./project.ts";
import { navigate } from "./route.ts";
import { useStudio } from "./studio-data.tsx";

type Toast = (text: string) => void;
type Level = "local" | "global";
type Row = SettingsView["rows"][number];
const show = (value: unknown) => (typeof value === "string" ? value : JSON.stringify(value));

const LEVEL_WORD = { local: "Workspace", global: "Global", default: "Default" } as const;

/** The voice block as one object, from its dotted rows: it is written whole, so a level never holds half a voice. */
function voiceOf(rows: Row[]): Record<string, unknown> | undefined {
  const voice: Record<string, unknown> = {};
  for (const { key, value } of rows) {
    if (!key.startsWith("voice.")) continue;
    const path = key.split(".").slice(1);
    let at = voice;
    for (const name of path.slice(0, -1)) at = (at[name] ??= {}) as Record<string, unknown>;
    at[path.at(-1)!] = value;
  }
  return Object.keys(voice).length ? voice : undefined;
}

/** One change to save: a value, or none to reset the key at its level. */
interface Pending { value?: string; level: Level }
/** Saves changes in order; true when all were saved. */
type Apply = (changes: [string, Pending][]) => Promise<boolean>;

// The cards with changes not saved yet: leaving the page asks first.
const dirty = new Set<string>();
const watching = new Set<() => void>();
const say = () => { for (const tell of watching) tell(); };
/** The cards with changes not saved, for the list of parts to mark them. */
const useUnsaved = () => useSyncExternalStore((tell) => { watching.add(tell); return () => { watching.delete(tell); }; }, () => [...dirty].join(" ")).split(" ");
addEventListener("beforeunload", (event) => { if (dirty.size) event.preventDefault(); });
function useDirty(card: string, count: number) {
  useEffect(() => {
    if (count) dirty.add(card); else dirty.delete(card);
    say();
    return () => { dirty.delete(card); say(); };
  }, [card, count]);
}

/** A card's changes, kept until saved or discarded. A value is saved at the level chosen when saving; a reset, at its own. */
function useDraft(card: string, apply: Apply, at: Level) {
  const [pending, setPending] = useState<Record<string, Pending>>({});
  const [busy, setBusy] = useState(false);
  const count = Object.keys(pending).length;
  useDirty(card, count);
  const edit = (change: (all: Record<string, Pending>) => void) => setPending((all) => { const next = { ...all }; change(next); return next; });
  return {
    count, busy,
    has: (key: string) => key in pending,
    /** What the control shows: the change, or the saved value; a reset shows the default. */
    shown: (key: string, saved: string, fallback: string) => (key in pending ? pending[key]!.value ?? fallback : saved),
    set: (key: string, value: string, level: Level, saved: string) => edit((all) => { if (value === saved || value === "") delete all[key]; else all[key] = { value, level }; }),
    reset: (key: string, level: Level) => edit((all) => { all[key] = { level }; }),
    drop: (key: string) => edit((all) => { delete all[key]; }),
    discard: () => setPending({}),
    save: async () => {
      setBusy(true);
      const changes = Object.entries(pending).map(([key, p]): [string, Pending] => [key, p.value === undefined ? p : { ...p, level: at }]);
      if (await apply(changes)) setPending({});
      setBusy(false);
    },
  };
}
type Draft = ReturnType<typeof useDraft>;

const SECTIONS: [string, string, LucideIcon][] = [
  ["voice", "Voice", Mic], ["keys", "Keys", KeyRound], ["runs", "Runs", Clock], ["brand", "Cards and brand", Brush], ["checks", "Checks", ShieldCheck], ["all", "All values", ListTree],
];

export function Settings({ part }: { part?: string }) {
  const { toast } = useStudio();
  const project = useProject();
  const view = usePolled<SettingsView>(`/api/settings${project ? `?workspace=${encodeURIComponent(project)}` : ""}`);
  const data = view.data;
  const [level, setLevel] = useState<Level>(project ? "local" : "global");
  const [keyName, setKeyName] = useState("");
  const unsaved = useUnsaved();
  useEffect(() => setLevel(project ? "local" : "global"), [project]);
  const shown = SECTIONS.some(([id]) => id === part) ? part! : "voice";
  const workspace = data?.workspace;
  const at: Level = workspace ? level : "global";
  const apply: Apply = async (changes) => {
    let done = 0;
    try {
      for (const [key, { value, level }] of changes) {
        await send<ChangedSetting>("/api/settings", { level, workspace: workspace?.id, key, ...(value === undefined ? {} : { value }) });
        done++;
      }
      toast(`Saved ${done} ${done === 1 ? "change" : "changes"}`);
      return true;
    } catch (error) {
      toast(done ? `Saved ${done}, then: ${(error as Error).message}` : (error as Error).message);
      return false;
    } finally { view.refresh(); }
  };
  const props = { view: data!, apply, at };
  // Every part stays on the page, the others hidden: changes not saved wait while another part is looked at.
  const only = (id: string, children: ReactNode) => <div hidden={shown !== id}>{children}</div>;
  return (
    <Screen>
      <PageHeader title="Settings" note={workspace?.title ?? "Every workspace"} />
      {view.error && !data && <Notice>{view.error}</Notice>}
      <div className="grid items-start gap-6 lg:grid-cols-[200px_minmax(0,820px)] lg:gap-10">
        <nav aria-label="Parts of the settings" className="flex gap-0.5 overflow-x-auto no-scrollbar max-lg:-mx-1 max-lg:px-1 lg:sticky lg:top-8 lg:flex-col">
          {SECTIONS.map(([id, label, Icon]) => (
            <a key={id} href={`/settings/${id}`} aria-current={shown === id ? "page" : undefined}
              className="flex h-9 shrink-0 items-center gap-3 rounded-lg px-3 text-muted-foreground transition-colors hover:bg-accent/60 hover:text-foreground aria-[current=page]:bg-accent aria-[current=page]:font-medium aria-[current=page]:text-foreground">
              <Icon className="size-4" strokeWidth={1.75} aria-hidden />{label}
              {unsaved.includes(id) && <i title="Changes not saved" className="ml-auto size-2 rounded-full bg-you" />}
            </a>
          ))}
        </nav>
        {!data ? !view.error && <Skeleton className="h-96 rounded-2xl" /> : <div className="flex min-w-0 flex-col gap-4" key={workspace?.id ?? ""}>
          {(shown === "voice" || shown === "runs" || shown === "all") && (!workspace ? <p className="text-muted-foreground">These apply to every workspace. Pick one at the top of the side bar to give it its own.</p> : <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <span className="text-muted-foreground">Save changes to</span>
            <Segments label="Save changes to" value={at} onChange={(next) => setLevel(next as Level)} options={[{ key: "local", label: workspace.title }, { key: "global", label: "Every workspace" }]} />
            <span className="text-xs text-ink-3">A workspace's own value wins</span>
          </div>)}
          {only("voice", <Voice {...props} toast={toast} addKey={(name) => { setKeyName(name); navigate("/settings/keys"); setTimeout(() => document.getElementById("key-value")?.focus(), 50); }} />)}
          {only("keys", <Keys view={data} name={keyName} setName={setKeyName} changed={view.refresh} toast={toast} />)}
          {only("runs", <Runs {...props} />)}
          {only("brand", <Brand {...props} />)}
          {only("checks", <Checks {...props} />)}
          {only("all", <Everything {...props} />)}
        </div>}
      </div>
    </Screen>
  );
}

/** Choices as cards with a radio each: a level, or when checks run. */
function Levels<T extends string>({ value, onChange, options, label, className }: {
  value: T; onChange: (value: T) => void; options: [T, string, string | undefined, boolean][]; label: string; className?: string;
}) {
  return (
    <RadioGroup value={value} onValueChange={(next) => onChange(next as T)} aria-label={label} className={cn("grid gap-2 sm:grid-cols-2", className)}>
      {options.map(([one, title, hint, disabled]) => (
        <Label key={one} htmlFor={`${label}-${one}`} className={cn("flex cursor-pointer items-start gap-3 rounded-xl border border-border p-3.5 font-normal transition-colors hover:bg-accent/60",
          value === one && "border-foreground bg-accent/40", disabled && "cursor-not-allowed opacity-50 hover:bg-transparent")}>
          <RadioGroupItem id={`${label}-${one}`} value={one} disabled={disabled} className="mt-0.5" />
          <span className="flex flex-col gap-0.5"><span className="text-sm font-medium">{title}</span>{hint && <span className="text-xs text-muted-foreground">{hint}</span>}</span>
        </Label>
      ))}
    </RadioGroup>
  );
}

/** The bar at a card's end while it has changes: discard them, or save them. */
function Confirm({ count, busy, save, discard, where }: { count: number; busy: boolean; save: () => void; discard: () => void; where: string }) {
  if (!count) return null;
  return (
    <div role="region" aria-label="Changes not saved" className="sticky bottom-3 z-10 mx-3 mb-3 flex flex-wrap items-center gap-3 rounded-xl bg-popover px-3.5 py-2.5 shadow-lift">
      <span aria-hidden className="size-2 rounded-full bg-you" />
      <span className="flex-1 text-sm"><b className="font-semibold">{count} {count === 1 ? "change" : "changes"}</b> <span className="text-muted-foreground">not saved, for {where}</span></span>
      <Button size="sm" variant="ghost" disabled={busy} onClick={discard}>Discard</Button>
      <Button size="sm" disabled={busy} onClick={save}>{busy ? "Saving…" : "Save changes"}</Button>
    </div>
  );
}

function Group({ title, hint, children, aside, footer }: { title: string; hint: string; children: ReactNode; aside?: ReactNode; footer?: ReactNode }) {
  return (
    <Card className="gap-0 py-0">
      <div className="flex items-start gap-4 border-b border-border px-5 py-4">
        <div className="flex min-w-0 flex-1 flex-col gap-1"><h2 className="title text-lg">{title}</h2><p className="text-[0.8125rem] leading-relaxed text-muted-foreground">{hint}</p></div>
        {aside}
      </div>
      <div className="flex flex-col divide-y divide-border">{children}</div>
      {footer}
    </Card>
  );
}

/** A heading inside a card, above a few fields. */
const Sub = ({ children }: { children: ReactNode }) => <div className="px-5 pt-6 pb-2 font-medium">{children}</div>;

interface FieldState { row?: Row; edited?: boolean; reset?: () => void; undo?: () => void }

/** One setting: what it is, a hint, its control, and where its value comes from; a reset when a level sets it, an undo when changed. */
function Field({ label, hint, row, edited, reset, undo, children }: FieldState & { label: string; hint?: ReactNode; children: ReactNode }) {
  const level = row?.level ?? "default";
  const tool = (name: string, icon: ReactNode, onClick: () => void) => (
    <Tooltip>
      <TooltipTrigger asChild><Button size="icon-sm" variant="ghost" aria-label={`${name}: ${label}`} onClick={onClick}>{icon}</Button></TooltipTrigger>
      <TooltipContent>{name}</TooltipContent>
    </Tooltip>);
  return (
    <div className={cn("relative grid gap-x-6 gap-y-2.5 px-5 py-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,400px)] sm:items-center",
      edited && "bg-now-soft/50")}>
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="text-sm font-medium">{label}</span>
        {hint && <span className="text-xs leading-relaxed text-muted-foreground">{hint}</span>}
      </div>
      <div className="flex min-w-0 items-center gap-2">
        <div className="flex min-w-0 flex-1 items-center gap-2">{children}</div>
        {edited
          ? <Badge variant="now" className="w-[84px] justify-center" title="Changed, not saved yet">Edited</Badge>
          : <Badge variant={level === "default" ? "outline" : "muted"} className={cn("w-[84px] justify-center font-normal", level === "default" && "text-muted-foreground")}
            title={`This value comes from ${level === "default" ? "flow-reel's default" : level === "local" ? "this workspace" : "the global configuration"}`}>{LEVEL_WORD[level]}</Badge>}
        <span className="flex w-7 justify-center">
          {edited && undo ? tool("Undo this change", <Undo2 />, undo)
            : reset && level !== "default" ? tool("Reset to the next level's value (saved when you save)", <RotateCcw />, reset) : null}
        </span>
      </div>
    </div>
  );
}

// Radix's select takes no empty value: "none" stands for it.
const NONE = "\u0000none";
function Select({ value, options, onChange, label }: { value: string; options: (string | [string, string])[]; onChange: (value: string) => void; label: string }) {
  return (
    <Choose value={value === "" ? NONE : value} onValueChange={(next) => onChange(next === NONE ? "" : next)}>
      <SelectTrigger aria-label={label} className="w-full min-w-0"><SelectValue /></SelectTrigger>
      <SelectContent>
        {options.map((o) => { const [v, text] = typeof o === "string" ? [o, o] : o; return <SelectItem key={v} value={v === "" ? NONE : v}>{text}</SelectItem>; })}
      </SelectContent>
    </Choose>
  );
}

function Typed({ value, placeholder, onChange, label, type = "text", unit }: {
  value: string; placeholder?: string; onChange: (value: string) => void; label: string; type?: "text" | "number" | "time"; unit?: string;
}) {
  return (
    <div className="relative w-full min-w-0">
      <Input type={type} aria-label={label} placeholder={placeholder} value={value} spellCheck={false} className={cn("font-mono text-xs", unit && "pr-12")}
        onChange={(e) => onChange(e.currentTarget.value.trim())} />
      {unit && <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-muted-foreground">{unit}</span>}
    </div>
  );
}

/** A card's settings by key: what each shows, how a change goes into the draft, and the state of its field. */
function binder(view: SettingsView, draft: Draft, level: Level) {
  const row = (key: string) => view.rows.find((r) => r.key === key);
  const fallback = (key: string) => { const d = view.settable[key]?.default; return d === undefined ? "" : show(d); };
  const saved = (key: string) => { const r = row(key); return r ? show(r.value) : fallback(key); };
  return {
    value: (key: string) => draft.shown(key, saved(key), fallback(key)),
    set: (key: string) => (value: string) => draft.set(key, value, level, saved(key)),
    field: (key: string): FieldState => {
      const r = row(key);
      return { row: r, edited: draft.has(key), undo: () => draft.drop(key),
        reset: r && r.level !== "default" ? () => draft.reset(key, r.level as Level) : undefined };
    },
  };
}

const where = (at: Level) => (at === "local" ? "this workspace" : "every workspace");

function Voice({ view, at, apply, toast, addKey }: { view: SettingsView; at: Level; apply: Apply; toast: Toast; addKey: (name: string) => void }) {
  const [trying, setTrying] = useState(false);
  const [said, setSaid] = useState<TriedVoice>();
  // The voice as it would be saved: undefined while unchanged, null to remove it.
  const [draft, setDraft] = useState<{ voice: Record<string, unknown> | null; level: Level }>();
  const [busy, setBusy] = useState(false);
  const saved = voiceOf(view.rows);
  const voice = draft ? draft.voice ?? undefined : saved;
  const rowOf = (key: string) => view.rows.find((r) => r.key === key);
  const level = view.rows.find((r) => r.key.startsWith("voice"))?.level;
  const from = level === "local" || level === "global" ? level : undefined;
  const known = view.voices.find(({ name }) => name === voice?.adapter);
  // A level holds a voice whole: changing one part where another level's voice applies copies all of it there.
  const elsewhere = from !== undefined && from !== at;
  const FIELDS = ["adapter", "speaker", "language", "model", "baseUrl"];
  const changed = (field: string) => draft !== undefined && (draft.voice === null ? saved?.[field] !== undefined : draft.voice[field] !== saved?.[field]);
  const count = draft === undefined ? 0 : draft.voice === null ? 1 : FIELDS.filter(changed).length;
  useDirty("voice", count);
  const propose = (next: Record<string, unknown> | null, to: Level = at) =>
    setDraft(JSON.stringify(next ?? undefined) === JSON.stringify(saved) ? undefined : { voice: next, level: to });
  const set = (field: string) => (value: string) => {
    const next = { ...voice };
    if (value) next[field] = value; else delete next[field];
    propose(next);
  };
  const undo = (field: string) => () => set(field)((saved?.[field] as string) ?? "");
  const save = async () => {
    setBusy(true);
    if (await apply([["voice", { ...(draft!.voice ? { value: JSON.stringify(draft!.voice) } : {}), level: draft!.voice ? at : draft!.level }]])) setDraft(undefined);
    setBusy(false);
  };
  const keyName = (voice?.key as { name?: string } | undefined)?.name ?? known?.key;
  const keySaved = keyName && view.keys.some(({ name }) => name === keyName);
  const tryIt = async () => {
    setTrying(true);
    try {
      const tried = await send<TriedVoice>("/api/voice/try", { workspace: view.workspace!.id });
      setSaid(tried);
      await play(tried.audio);
    } catch (error) { toast((error as Error).message); }
    setTrying(false);
  };
  const state = (field: string): FieldState => ({ row: rowOf(`voice.${field}`), edited: changed(field), undo: undo(field) });
  const choices = (list: string[] | undefined, field: string, label: string, fallback: string) => list
    ? <Select label={label} value={(voice?.[field] as string) || fallback} options={list} onChange={set(field)} />
    : <Typed label={label} value={(voice?.[field] as string) ?? ""} placeholder={`${fallback} (default)`} onChange={set(field)} />;
  return (
    <Group title="Voice" hint="Who speaks the comments of your reels. With no voice, a reel is silent, with captions."
      aside={<Button size="sm" variant="outline" disabled={!view.workspace || trying || count > 0}
        title={!view.workspace ? "Pick a workspace to try its voice" : count ? "Save or discard the changes first: it speaks the saved voice" : undefined} onClick={tryIt}>
        <Play className="fill-current" />{trying ? "Speaking…" : "Try it"}</Button>}
      footer={<Confirm count={count} busy={busy} save={save} discard={() => setDraft(undefined)} where={where(draft?.voice === null ? draft.level : at)} />}>
      {elsewhere && <Notice tone="now" className="m-4 text-xs">{at === "local"
        ? "This voice comes from the global configuration. Saving a change here copies the whole voice into this workspace's flow-reel.json; after that, changes to the global voice no longer reach it."
        : "This workspace has its own voice, so a change saved to the global configuration won't apply here. Save to This workspace to change what this workspace uses."}</Notice>}
      <Field label="Voice" hint="A local voice runs on this computer; a cloud voice needs its key." row={rowOf("voice.adapter") ?? rowOf("voice")}
        edited={changed("adapter")} undo={() => setDraft(undefined)} reset={from && (() => propose(null, from))}>
        <Select label="Voice" value={(voice?.adapter as string) ?? ""}
          onChange={(v) => (v ? propose(v === saved?.adapter ? saved! : { adapter: v }) : elsewhere
            ? toast("This voice comes from the global configuration: choose Every workspace, then None.") : propose(null, from ?? at))}
          options={[["", "None: silent, with captions"], ...view.voices.map(({ name, cloud }): [string, string] => [name, `${name}${cloud ? " (cloud)" : " (local)"}`])]} />
      </Field>
      {known && <>
        <Field label="Speaker" hint={known.speakers ? "One of the model's voices." : "Any of the provider's voices."} {...state("speaker")}>
          {choices(known.speakers, "speaker", "Speaker", known.speaker)}
        </Field>
        <Field label="Language" hint={known.languages ? undefined : <><code className="font-mono">auto</code>, or a two-letter code such as <code className="font-mono">fr</code>.</>} {...state("language")}>
          {choices(known.languages, "language", "Language", known.language)}
        </Field>
        {known.cloud && <>
          <Field label="Model" hint="Any of the provider's speech models." {...state("model")}>
            <Typed label="Model" value={(voice?.model as string) ?? ""} placeholder={known.model ? `${known.model} (default)` : "required"} onChange={set("model")} />
          </Field>
          <Field label="Server" hint="The API root the voice is asked at." {...state("baseUrl")}>
            <Typed label="Server" value={(voice?.baseUrl as string) ?? ""} placeholder={known.baseUrl ?? "https://tts.example.com/v1"} onChange={set("baseUrl")} />
          </Field>
          {keyName && <div className={cn("flex items-center gap-3 px-5 py-3 text-sm", keySaved ? "text-run-ink" : "bg-fail-soft text-fail")}>
            <KeyRound className="size-4 shrink-0" aria-hidden />
            <span className="flex-1">{keySaved ? <><span className="font-mono">{keyName}</span> is saved.</> : <>This voice needs <span className="font-mono">{keyName}</span>, and it isn't saved.</>}</span>
            {!keySaved && <Button size="sm" variant="outline" onClick={() => addKey(keyName)}>Add it</Button>}
          </div>}
        </>}
      </>}
      {said && <p className="px-5 py-3 text-sm">“{said.text}” <span className="ml-1 font-mono text-2xs text-muted-foreground">{said.voice.adapter}, {said.voice.voice}, {said.voice.language}</span></p>}
      {!known?.cloud && voice && <p className="px-5 py-3 text-xs text-muted-foreground">The local voice is tried only while its server runs: <code className="font-mono">flow-reel voice start</code>.</p>}
    </Group>
  );
}

function Keys({ view, name, setName, changed, toast }: { view: SettingsView; name: string; setName: (name: string) => void; changed: () => void; toast: Toast }) {
  const workspace = view.workspace?.id;
  const [scope, setScope] = useState<Level>("global");
  const [server, setServer] = useState("");
  const [value, setValue] = useState("");
  // The key whose removal waits for a second click.
  const [removing, setRemoving] = useState<string>();
  const usual = new Set(view.voices.flatMap(({ key }) => (key ? [key] : [])));
  const save = async () => {
    try {
      const saved = await send<KeyView>("/api/keys", { name: name.trim(), scope, ...(scope === "local" ? { workspace } : {}), ...(server.trim() ? { server: server.trim() } : {}), value });
      setValue(""); setName(""); setServer("");
      toast(`${saved.name} (${saved.scope}) is saved in ${saved.store === "keychain" ? "the system keychain" : "the credentials file"}, for ${saved.server} only`);
      changed();
    } catch (error) { setValue(""); toast((error as Error).message); }
  };
  const remove = async (key: KeyView) => {
    setRemoving(undefined);
    try {
      await send("/api/keys/remove", { name: key.name, scope: key.scope, workspace: key.workspace });
      toast(`${key.name} (${key.scope}) is removed`);
      changed();
    } catch (error) { toast((error as Error).message); }
  };
  return (
    <Group title="Keys" hint="Kept in the system keychain, or a file only you can read. A key goes only to the server it was saved for.">
      <ul className="flex flex-col divide-y divide-border">
        {view.keys.map((key) => {
          const id = `${key.scope}/${key.name}`;
          return (
            <li key={id} className={cn("flex flex-wrap items-center gap-3 px-5 py-3", removing === id && "bg-fail-soft")}>
              <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-lg bg-raised text-ink-2"><KeyRound className="size-3.5" /></span>
              <span className="flex min-w-0 flex-1 flex-col"><b className="truncate font-mono text-sm font-medium">{key.name}</b><span className="truncate font-mono text-2xs text-muted-foreground">{key.server}</span></span>
              {removing === id ? <>
                <span className="text-sm text-fail">Remove it? It can't be brought back.</span>
                <Button size="sm" variant="outline" onClick={() => setRemoving(undefined)}>Keep</Button>
                <Button size="sm" variant="destructive" onClick={() => remove(key)}>Remove</Button>
              </> : <>
                <Badge variant="muted" className="font-normal">{key.scope === "global" ? "every workspace" : "this workspace"}</Badge>
                <Badge variant="outline" className="font-normal text-muted-foreground">{key.store === "keychain" ? "keychain" : "file"}</Badge>
                <Button size="icon-sm" variant="ghost" className="hover:text-fail" aria-label={`Remove ${key.name}`} title="Remove" onClick={() => setRemoving(id)}><Trash2 /></Button>
              </>}
            </li>);
        })}
        {!view.keys.length && <li className="px-5 py-4 text-sm text-muted-foreground">No keys are saved. A cloud voice needs one.</li>}
      </ul>
      <form className="flex flex-col gap-4 px-5 py-4" autoComplete="off" onSubmit={(event) => { event.preventDefault(); void save(); }}>
        <span className="font-medium">Save a key</span>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="key-name" className="text-xs font-normal text-muted-foreground">Name</Label>
            <Input id="key-name" className="font-mono text-xs" placeholder="OPENAI_API_KEY" list="usual-keys" value={name} onChange={(e) => setName(e.currentTarget.value.toUpperCase())} />
            <datalist id="usual-keys">{[...usual].map((key) => <option key={key} value={key} />)}</datalist>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="key-server" className="text-xs font-normal text-muted-foreground">Server {usual.has(name) && "(known, can stay empty)"}</Label>
            <Input id="key-server" className="font-mono text-xs" placeholder={usual.has(name) ? "its provider's" : "https://tts.example.com"} value={server} onChange={(e) => setServer(e.currentTarget.value)} />
          </div>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="key-value" className="text-xs font-normal text-muted-foreground">Key (not shown, and never sent back)</Label>
          <Input id="key-value" className="font-mono text-xs" type="password" placeholder="••••••••••••" autoComplete="new-password" spellCheck={false}
            value={value} onChange={(e) => setValue(e.currentTarget.value)} />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <RadioGroup value={scope} onValueChange={(next) => setScope(next as Level)} aria-label="For" className="flex flex-wrap gap-4">
            <Label className="flex items-center gap-2 font-normal"><RadioGroupItem value="global" />Every workspace</Label>
            <Label className={cn("flex items-center gap-2 font-normal", !workspace && "opacity-50")}><RadioGroupItem value="local" disabled={!workspace} />This workspace</Label>
          </RadioGroup>
          <Button type="submit" disabled={!name.trim() || !value}>Save key</Button>
        </div>
      </form>
    </Group>
  );
}

const PHASES: [string, string, string][] = [
  ["record", "Recording", "The script runs in the browser."], ["voice", "Voicing", "The comments are spoken."], ["render", "Rendering", "The video is made."],
  ["held", "Held", "A held run waits for you."], ["away", "Tab closed", "A held run waits once its tab is closed."],
];

interface CardProps { view: SettingsView; apply: Apply; at: Level }

function Runs({ view, apply, at }: CardProps) {
  const draft = useDraft("runs", apply, at);
  const { value, set, field } = binder(view, draft, at);
  return (
    <Group title="Runs" hint="How runs record, how long each phase may take before it stops, and how much history keeps its files."
      footer={<Confirm {...draft} where={where(at)} />}>
      <Field label="Browser automation" hint="What runs your scripts." {...field("integration")}>
        <Select label="Browser automation" value={value("integration")} options={[...view.settable.integration!.choices!]} onChange={set("integration")} />
      </Field>
      <Sub>Time limits</Sub>
      {PHASES.map(([phase, label, hint]) => (
        <Field key={phase} label={label} hint={hint} {...field(`limits.${phase}`)}>
          <Typed label={`${label} limit`} type="number" unit="min" value={value(`limits.${phase}`)} onChange={set(`limits.${phase}`)} />
        </Field>))}
      <Sub>History</Sub>
      <Field label="Runs that keep their files" hint="Per script. Older runs stay listed; their heavy files go." {...field("keepRuns")}>
        <Typed label="Runs that keep their files" type="number" unit="runs" value={value("keepRuns")} onChange={set("keepRuns")} />
      </Field>
    </Group>
  );
}

/** Settings only a workspace's own file takes: shown, but asking for a workspace without one. */
function needsWorkspace(view: SettingsView) {
  return !view.workspace && <p className="px-5 py-6 text-sm text-muted-foreground">These belong to one workspace. Pick one at the top of the side bar.</p>;
}

function Brand({ view, apply }: CardProps) {
  const draft = useDraft("brand", apply, "local");
  const { value, set, field } = binder(view, draft, "local");
  const transitions = [...view.settable["brand.enter"]!.choices!];
  const theme = value("brand.theme"), look = view.themes.find((t) => t.name === theme);
  return (
    <Group title="Cards and brand" hint="How cards and overlays look in this workspace's reels."
      footer={<Confirm {...draft} where="this workspace" />}>
      {needsWorkspace(view) || <>
        {look && <figure className="flex max-w-xl flex-col gap-2 p-5">
          <div className="@container relative flex aspect-video flex-col justify-end overflow-hidden rounded-xl p-[7%] shadow-lift-sm" style={{ background: look.bg, color: look.fg }}>
            <i className="mb-[3%] h-[1.4%] w-[9%] rounded-full" style={{ background: value("brand.accent") || look.accent }} />
            <span className="text-[7cqw] leading-[1.05] font-semibold tracking-tight text-balance">{view.workspace!.title}</span>
            <span className="mt-[2%] text-[2.6cqw] opacity-70">What it does, in a minute</span>
          </div>
          <figcaption className="text-xs text-ink-3">A sketch of a card with these colours; your fonts and logo show in the reel</figcaption>
        </figure>}
        <div className={cn("relative flex flex-col gap-3 px-5 py-4", draft.has("brand.theme") && "bg-now-soft/50")}>
          <div className="flex flex-col gap-0.5"><span className="text-sm font-medium">Theme</span><span className="text-xs text-muted-foreground">Every card uses it unless it sets its own.</span></div>
          <RadioGroup value={theme} onValueChange={set("brand.theme")} aria-label="Theme" className="grid grid-cols-[repeat(auto-fill,minmax(112px,1fr))] gap-2">
            {view.themes.map((t) => (
              <Label key={t.name} className={cn("flex cursor-pointer flex-col gap-2 rounded-lg border border-border p-2 font-normal transition-colors hover:border-ink-3",
                theme === t.name && "border-foreground bg-accent/40")}>
                <RadioGroupItem value={t.name} className="sr-only" />
                <span className="relative flex h-14 items-end self-stretch rounded-md p-2 text-lg font-semibold ring-1 ring-black/5" style={{ background: t.bg, color: t.fg }}>
                  Aa<i className="absolute top-2 right-2 size-3 rounded-full" style={{ background: t.accent }} />
                </span>
                <span className="text-xs">{t.name}</span>
              </Label>))}
          </RadioGroup>
        </div>
        <Field label="Accent" hint="Replaces the theme's accent." {...field("brand.accent")}>
          <input type="color" aria-label="Accent colour" className="h-9 w-10 shrink-0 cursor-pointer rounded-md border border-input bg-transparent p-1"
            value={value("brand.accent") || view.themes.find((t) => t.name === theme)?.accent} onChange={(e) => set("brand.accent")(e.currentTarget.value)} />
          <Typed label="Accent" value={value("brand.accent")} placeholder="the theme's" onChange={set("brand.accent")} />
        </Field>
        <Field label="Cards come in" {...field("brand.enter")}>
          <Select label="Cards come in" value={value("brand.enter")} options={transitions} onChange={set("brand.enter")} />
        </Field>
        <Field label="Cards go out" {...field("brand.exit")}>
          <Select label="Cards go out" value={value("brand.exit")} options={transitions} onChange={set("brand.exit")} />
        </Field>
        <Field label="Logo" hint="SVG, PNG, JPEG or WebP, from the scripts folder." {...field("brand.logo")}>
          <Typed label="Logo" value={value("brand.logo")} placeholder="logo.svg" onChange={set("brand.logo")} />
        </Field>
        <Field label="Heading font" hint="Inter Tight unless set." {...field("brand.fonts.heading")}>
          <Typed label="Heading font" value={value("brand.fonts.heading")} placeholder="fonts/heading.woff2" onChange={set("brand.fonts.heading")} />
        </Field>
        <Field label="Body font" hint="Inter unless set." {...field("brand.fonts.body")}>
          <Typed label="Body font" value={value("brand.fonts.body")} placeholder="fonts/body.woff2" onChange={set("brand.fonts.body")} />
        </Field>
      </>}
    </Group>
  );
}

const EVERY_WORDS: Record<string, [string, string]> = {
  never: ["Never", "Only when you check"], night: ["Every night", "While the studio runs"], week: ["Every week", "On Mondays"],
};

function Checks({ view, apply }: CardProps) {
  const draft = useDraft("checks", apply, "local");
  const { value, set, field } = binder(view, draft, "local");
  const order = Object.keys(EVERY_WORDS);
  return (
    <Group title="Checks" hint="The studio runs the reels' scripts against your app to find the ones it broke. It clicks and types in the app for real."
      footer={<Confirm {...draft} where="this workspace" />}>
      {needsWorkspace(view) || <>
        <div className={cn("relative px-5 py-4", draft.has("checks.every") && "bg-now-soft/50")}>
          <Levels label="When" className="sm:grid-cols-3" value={value("checks.every")} onChange={set("checks.every")}
            options={[...view.settable["checks.every"]!.choices!].sort((a, b) => order.indexOf(a) - order.indexOf(b))
              .map((every): [string, string, string | undefined, boolean] => [every, EVERY_WORDS[every]?.[0] ?? every, EVERY_WORDS[every]?.[1], false])} />
        </div>
        {value("checks.every") !== "never" && <Field label="At" hint="This computer's time." {...field("checks.at")}>
          <Typed label="At" type="time" value={value("checks.at")} onChange={set("checks.at")} />
        </Field>}
      </>}
    </Group>
  );
}

/** Every value as `flow-reel config list` shows it, and a key set by name, for what has no control above. */
function Everything({ view, apply, at }: CardProps) {
  const [key, setKey] = useState("");
  const [value, setValue] = useState("");
  const [find, setFind] = useState("");
  const rows = view.rows.filter((r) => `${r.key} ${show(r.value)}`.toLowerCase().includes(find.toLowerCase()));
  return (
    <Group title="All values" hint="Everything that applies, as flow-reel config list shows it, and any key by name.">
          <div className="px-5 py-3"><SearchBox value={find} onChange={setFind} placeholder="Find a value" /></div>
          <ul className="flex flex-col divide-y divide-border">
            {rows.map((r) => (
              <li key={r.key} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_84px_auto] items-center gap-3 px-5 py-2">
                <span className="truncate font-mono text-xs">{r.key}</span>
                <span className="truncate font-mono text-xs text-muted-foreground" title={show(r.value)}>{show(r.value)}</span>
                <Badge variant={r.level === "default" ? "outline" : "muted"} className="justify-center font-normal">{LEVEL_WORD[r.level]}</Badge>
                <Button size="xs" variant="ghost" onClick={() => { setKey(r.key); setValue(show(r.value)); }}>Edit</Button>
              </li>))}
            {!rows.length && <li className="px-5 py-4 text-sm text-muted-foreground">{find ? "No value matches" : "Nothing is set: every workspace uses the defaults"}</li>}
          </ul>
          <form className="flex flex-wrap items-center gap-2 px-5 py-4" onSubmit={async (event) => {
            event.preventDefault();
            if (await apply([[key.trim(), { value, level: at }]])) { setKey(""); setValue(""); }
          }}>
            <Input className="w-48 font-mono text-xs" aria-label="Key" placeholder="voice.speaker" value={key} onChange={(e) => setKey(e.currentTarget.value)} />
            <Input className="min-w-48 flex-1 font-mono text-xs" aria-label="Value" placeholder={'nova, 30, or {"adapter":"openai"}'} value={value} onChange={(e) => setValue(e.currentTarget.value)} />
            <Button type="submit" disabled={!key.trim() || !value}>Set in {where(at)}</Button>
          </form>
    </Group>
  );
}

/** Plays a WAV given in base64. */
async function play(audio: string) {
  const bytes = Uint8Array.from(atob(audio), (char) => char.charCodeAt(0));
  const context = new AudioContext();
  const source = context.createBufferSource();
  source.buffer = await context.decodeAudioData(bytes.buffer);
  source.connect(context.destination);
  source.onended = () => context.close();
  source.start();
}
