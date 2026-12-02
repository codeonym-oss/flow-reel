// The workspace switcher (GH-153): all workspaces or one, a missing folder marked, and adding a workspace by its folder,
// typed or chosen from the computer's folders, with init when it has no flow-reel.json (story decision 003).
import { Fragment, useEffect, useState } from "react";
import { ArrowLeft, ArrowUp, Check, ChevronsUpDown, Folder, FolderPlus, FolderSearch, LayoutGrid } from "lucide-react";
import type { AddedWorkspace, Folders, Problem, WorkspaceView } from "../../src/studio/api.ts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandSeparator } from "@/components/ui/command";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import { WorkspaceMark } from "@/components/studio";
import { cn } from "@/lib/utils";
import { send } from "./data.ts";
import { chooseProject } from "./project.ts";

/** A folder by its last two names, the ones that tell workspaces apart; the whole path shows on hover. */
const short = (path: string) => {
  const names = path.split(/[\\/]/).filter(Boolean);
  return names.length > 2 ? `…/${names.slice(-2).join("/")}` : path;
};

export function Switcher({ workspaces, chosen, toast, added, compact = false }: {
  workspaces: WorkspaceView[]; chosen?: WorkspaceView; toast: (text: string) => void; added: () => void; compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  useEffect(() => { if (!open) setAdding(false); }, [open]);
  const pick = (id: string) => { chooseProject(id); setOpen(false); };
  // Those whose folder is gone come last.
  const listed = [...workspaces].sort((a, b) => Number(a.missing) - Number(b.missing));
  const scripts = workspaces.reduce((sum, w) => sum + w.scripts, 0);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button aria-label={`Workspace: ${chosen?.title ?? "All workspaces"}`}
          className={cn("group flex min-w-0 items-center gap-2.5 rounded-lg border border-border bg-card text-left transition-colors hover:border-ink-3 hover:bg-accent/50 aria-expanded:border-ink-3",
            compact ? "h-8 max-w-56 px-2" : "h-11 w-full px-2.5")}>
          {chosen ? <WorkspaceMark title={chosen.title} className={compact ? "size-5" : "size-7"} />
            : <span className={cn("grid shrink-0 place-items-center rounded-md border border-border bg-raised text-ink-2", compact ? "size-5" : "size-7")}><LayoutGrid className="size-3.5" /></span>}
          <span className="flex min-w-0 flex-1 flex-col leading-tight">
            {!compact && <span className="text-2xs text-ink-3">Workspace</span>}
            <span className="truncate text-sm font-medium">{chosen?.title ?? "All workspaces"}</span>
          </span>
          <ChevronsUpDown className="size-3.5 shrink-0 text-ink-3 group-hover:text-foreground" aria-hidden />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" sideOffset={6} className="w-[min(420px,calc(100vw-24px))] gap-0 p-0">
        {adding
          ? <Add back={() => setAdding(false)} added={(id, text) => { toast(text); added(); pick(id); }} />
          : <Command>
            <CommandInput placeholder="Find a workspace…" />
            <CommandList className="max-h-[min(420px,60vh)]">
              <CommandEmpty>No workspace by that name.</CommandEmpty>
              <CommandGroup>
                <CommandItem value="all workspaces" onSelect={() => pick("")} className="gap-3 py-2">
                  <span className="grid size-7 shrink-0 place-items-center rounded-md border border-border bg-raised text-ink-2"><LayoutGrid className="size-3.5" /></span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="font-medium">All workspaces</span>
                    <span className="text-xs text-muted-foreground">{scripts} scripts on this computer</span>
                  </span>
                  {!chosen && <Check className="size-4 text-now" aria-label="Chosen" />}
                </CommandItem>
              </CommandGroup>
              <CommandSeparator />
              <CommandGroup heading={`Workspaces · ${workspaces.length}`}>
                {listed.map((w) => (
                  <CommandItem key={w.id} value={`${w.title} ${w.root} ${w.id}`} onSelect={() => pick(w.id)} className="gap-3 py-2">
                    <WorkspaceMark title={w.title} className="size-7" muted={w.missing} />
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className={cn("truncate font-medium", w.missing && "text-muted-foreground")}>{w.title}</span>
                      <span className="truncate font-mono text-2xs text-muted-foreground" title={w.root}>{short(w.root)}</span>
                    </span>
                    {w.missing ? <Badge variant="fail">Folder gone</Badge>
                      : <span className="font-mono text-2xs text-muted-foreground tabular">{w.scripts} {w.scripts === 1 ? "script" : "scripts"}</span>}
                    {w.id === chosen?.id && <Check className="size-4 text-now" aria-label="Chosen" />}
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
            <div className="border-t border-border p-1.5">
              <Button variant="ghost" className="w-full justify-start text-muted-foreground" onClick={() => setAdding(true)}>
                <FolderPlus />Add a workspace…
              </Button>
            </div>
          </Command>}
      </PopoverContent>
    </Popover>
  );
}

function Add({ back, added }: { back: () => void; added: (id: string, text: string) => void }) {
  const [path, setPath] = useState("");
  const [browsing, setBrowsing] = useState(false);
  const [offer, setOffer] = useState<Extract<AddedWorkspace, { needs: "init" }>>();
  const [title, setTitle] = useState("");
  const [problem, setProblem] = useState<string>();
  const [busy, setBusy] = useState(false);
  const submit = async (folder = path.trim(), init?: { title: string }) => {
    setBusy(true);
    setProblem(undefined);
    try {
      const answer = await send<AddedWorkspace>("/api/workspaces", { path: folder, ...(init ? { init } : {}) });
      if ("needs" in answer) { setOffer(answer); setTitle(answer.title); }
      else { added(answer.added.id, `${answer.added.title} (${answer.added.slug}) is a workspace on this computer.`); setPath(""); setOffer(undefined); }
    } catch (error) { setProblem((error as Error).message); }
    setBusy(false);
  };
  return (
    <form className="flex flex-col gap-3 p-3" onSubmit={(event) => { event.preventDefault(); if (path.trim()) void submit(); else setProblem("Choose or type a folder first."); }}>
      <div className="flex items-center gap-2">
        <Button type="button" variant="ghost" size="icon-sm" aria-label="Back to the workspaces" onClick={back}><ArrowLeft /></Button>
        <span className="text-sm font-semibold">Add a workspace</span>
      </div>
      <Field data-invalid={problem ? true : undefined}>
        <FieldLabel htmlFor="ws-path">Your app's folder</FieldLabel>
        <div className="flex gap-2">
          <Input id="ws-path" className="font-mono text-xs" placeholder="~/code/my-app" value={path} autoComplete="off" spellCheck={false} autoFocus
            aria-invalid={problem ? true : undefined} onChange={(event) => { setPath(event.target.value); setOffer(undefined); }} />
          <Button type="button" variant="outline" aria-expanded={browsing} onClick={() => setBrowsing(!browsing)}><FolderSearch />Browse</Button>
        </div>
        {problem ? <FieldError>{problem}</FieldError>
          : !offer && !browsing && <FieldDescription>With no flow-reel.json there, the studio offers to make it, as <code>flow-reel init</code> does.</FieldDescription>}
      </Field>
      {browsing && <Browser from={path.trim()} chosen={(folder) => { setPath(folder); setBrowsing(false); setOffer(undefined); void submit(folder); }} />}
      {offer && <div className="flex flex-col gap-2.5 rounded-lg border border-now/30 bg-now-soft p-3">
        <p className="text-xs leading-relaxed">
          <span className="font-mono">{offer.root}</span> has no flow-reel.json yet. Make it a workspace, with its scripts in{" "}
          <span className="font-mono">{offer.scripts}/</span>, as <code>flow-reel init</code> does:
        </p>
        <div className="flex gap-2">
          <Input aria-label="The workspace's title" value={title} onChange={(event) => setTitle(event.target.value)} />
          <Button type="button" variant="brand" disabled={busy || !title.trim()} onClick={() => void submit(path.trim(), { title: title.trim() })}>Make it a workspace</Button>
        </div>
      </div>}
      {!offer && <Button type="submit" variant="brand" disabled={busy}>{busy ? "Adding…" : "Add the workspace"}</Button>}
    </form>
  );
}

/** The computer's folders, one at a time, from the typed folder or the home folder. */
function Browser({ from, chosen }: { from: string; chosen: (folder: string) => void }) {
  const [at, setAt] = useState<Folders>();
  const [problem, setProblem] = useState<string>();
  const go = async (path?: string): Promise<void> => {
    try {
      const response = await fetch(`/api/folders${path ? `?path=${encodeURIComponent(path)}` : ""}`);
      const answer = await response.json() as Folders | Problem;
      if (!response.ok) throw new Error((answer as Problem).error);
      setAt(answer as Folders);
      setProblem(undefined);
    } catch (error) {
      // A typed folder that isn't one starts from home instead.
      if (path && path === from) return go();
      setProblem((error as Error).message);
    }
  };
  useEffect(() => { void go(from || undefined); }, []);
  if (!at) return <div className="rounded-lg border border-border p-3 text-xs text-muted-foreground">{problem ?? "Reading folders…"}</div>;
  // The path as links, from the home folder when it is inside it.
  const inHome = at.path === at.home || at.path.startsWith(`${at.home}/`);
  const base = inHome ? at.home : "";
  const names = at.path.slice(base.length).split("/").filter(Boolean);
  const crumbs = [{ label: inHome ? "~" : "/", path: base || "/" },
    ...names.map((name, i) => ({ label: name, path: `${base}/${names.slice(0, i + 1).join("/")}` }))];
  return (
    <div className="flex min-w-0 flex-col overflow-hidden rounded-lg border border-border bg-background">
      <div className="flex min-w-0 items-center gap-1.5 border-b border-border p-1.5">
        <Button type="button" variant="ghost" size="icon-sm" aria-label="The folder above" disabled={!at.parent} onClick={() => void go(at.parent)}><ArrowUp /></Button>
        <nav aria-label="Folder" className="flex min-w-0 items-center gap-0.5 overflow-x-auto font-mono text-2xs whitespace-nowrap no-scrollbar">
          {crumbs.map((c, i) => <Fragment key={c.path}>
            {i > 0 && <span className="text-ink-3">/</span>}
            <button type="button" aria-current={i === crumbs.length - 1 ? "location" : undefined} onClick={() => void go(c.path)}
              className="rounded px-1 py-0.5 text-muted-foreground hover:bg-accent hover:text-foreground aria-[current]:font-semibold aria-[current]:text-foreground">{c.label}</button>
          </Fragment>)}
        </nav>
      </div>
      <ScrollArea className="h-56">
        <ul aria-label={`The folders in ${at.path}`} className="flex flex-col p-1">
          {at.folders.length === 0 && <li className="p-2 text-xs text-muted-foreground">No folders here.</li>}
          {at.folders.map((f) => (
            <li key={f.name}>
              <button type="button" onClick={() => void go(`${at.path === "/" ? "" : at.path}/${f.name}`)}
                className="flex h-8 w-full items-center gap-2 rounded-md px-2 text-left text-sm hover:bg-accent">
                <Folder className="size-4 shrink-0 text-ink-3" aria-hidden />
                <span className="min-w-0 flex-1 truncate">{f.name}</span>
                {f.workspace && <Badge variant="now">workspace</Badge>}
              </button>
            </li>
          ))}
        </ul>
      </ScrollArea>
      <div className="flex items-center justify-between gap-2 border-t border-border p-1.5 pl-3">
        <span className="text-xs text-muted-foreground">{at.workspace ? "This folder is a workspace." : "Choose your app's folder."}</span>
        <Button type="button" size="sm" variant="brand" onClick={() => chosen(at.path)}>Use this folder</Button>
      </div>
      {problem && <p className="border-t border-border p-2 text-xs text-fail" role="alert">{problem}</p>}
    </div>
  );
}
