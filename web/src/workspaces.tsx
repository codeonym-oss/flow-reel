// The Workspaces page: every project flow-reel knows on this computer, how its reels stand, how its last runs went, and the
// disk its runs' files use, with Clean and the way to its settings.
import { useState } from "react";
import { FolderPlus, Settings2 } from "lucide-react";
import type { WorkspaceView } from "../../src/studio/api.ts";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { PageHeader, Screen, Section, WorkspaceMark } from "@/components/studio";
import { cn } from "@/lib/utils";
import { BarRow } from "./charts.tsx";
import { CleanButton } from "./clean.tsx";
import { groupBy, nameOf, plural, size, when } from "./data.ts";
import { chooseProject } from "./project.ts";
import { NEED, stateKey } from "./reels.ts";
import { navigate } from "./route.ts";
import { useStudio } from "./studio-data.tsx";
import { Add } from "./switcher.tsx";

const TOP = 6;

/** Every workspace, whatever the side bar has chosen: this is where they are managed. */
export function Workspaces() {
  const { everyWorkspace, everyRun, everyReel, titles, ready, toast, refresh } = useStudio();
  const [adding, setAdding] = useState(false);
  const total = everyWorkspace.reduce((sum, { bytes }) => sum + bytes, 0);
  const listed = [...everyWorkspace].sort((a, b) => Number(a.missing) - Number(b.missing) || Date.parse(b.latest?.startedAt ?? "1970") - Date.parse(a.latest?.startedAt ?? "1970"));
  const heavy = groupBy(everyRun.filter(({ files }) => files), ({ workspace, script }) => `${workspace}/${script}`)
    .map(({ key, items }) => ({ key, workspace: items[0]!.workspace, script: items[0]!.script, runs: items.length, bytes: items.reduce((sum, { bytes }) => sum + bytes, 0) })).filter(({ bytes }) => bytes).sort((a, b) => b.bytes - a.bytes);
  const using = [...everyWorkspace].filter(({ bytes }) => bytes > 0).sort((a, b) => b.bytes - a.bytes);
  return (
    <Screen>
      <PageHeader title="Workspaces" note={ready ? everyWorkspace.length : undefined} actions={<Button onClick={() => setAdding(true)}><FolderPlus />Add a workspace</Button>} />
      {!ready && <Skeleton className="h-80 rounded-2xl" />}
      <div className="grid gap-5 lg:grid-cols-2">{listed.map((one) => <Workspace key={one.id} workspace={one} need={everyReel.filter((item) => item.workspace.id === one.id && NEED.includes(stateKey(item))).length} />)}</div>
      {total > 0 && <div className="grid items-start gap-6 xl:grid-cols-2">
        <Section title="Disk" description={`${size(total)} of run files`}><div className="panel overflow-hidden"><ul className="divide-y divide-border">{using.map((one) => <BarRow key={one.id} title={one.title} value={size(one.bytes)} line={`${Math.round(one.bytes / total * 100)}%`} share={one.bytes / using[0]!.bytes} />)}</ul>
          <p className="border-t border-border px-5 py-3 text-xs text-ink-3">Recordings, voices and older versions. A reel in its project isn't counted, and cleaning never touches it.</p></div></Section>
        <Section title="Scripts with the most files"><div className="panel overflow-hidden"><ul className="divide-y divide-border">{heavy.slice(0, TOP).map((one) => <BarRow key={one.key} title={nameOf(one.script).title} line={`${titles.get(one.workspace)}, ${plural(one.runs, "run")}`} value={size(one.bytes)} share={one.bytes / heavy[0]!.bytes} />)}</ul></div></Section>
      </div>}
      <Dialog open={adding} onOpenChange={setAdding}>
        <DialogContent className="p-4 sm:max-w-lg"><DialogTitle className="title px-3 pt-2 text-lg">Add a workspace</DialogTitle><DialogDescription className="sr-only">Choose your app's folder</DialogDescription>
          <Add added={(id, text) => { toast(text); refresh(); chooseProject(id); setAdding(false); }} /></DialogContent>
      </Dialog>
    </Screen>
  );
}

function Workspace({ workspace: w, need }: { workspace: WorkspaceView; need: number }) {
  const longest = Math.max(1, ...w.last.map(({ seconds }) => seconds));
  const open = (path: string) => () => { chooseProject(w.id); navigate(path); };
  return (
    <article className={cn("panel flex flex-col overflow-hidden", w.missing && "opacity-75")}>
      <div className="flex items-start gap-4 p-5">
        <WorkspaceMark title={w.title} className="size-10 rounded-lg text-sm" />
        <div className="flex min-w-0 flex-1 flex-col"><h2 className="title truncate text-base">{w.title}</h2><span className="truncate font-mono text-xs leading-5 text-ink-3" title={w.root}>{w.root}</span></div>
        {w.missing ? <Badge variant="fail">Folder gone</Badge> : need > 0 ? <Badge variant="now">{need === 1 ? "1 needs you" : `${need} need you`}</Badge> : null}
      </div>
      <div className="flex items-end gap-6 px-5 pb-5">
        <dl className="flex gap-6">{([["Scripts", w.missing ? "–" : w.scripts], ["Runs", w.runs], ["Files", size(w.bytes)]] as const).map(([name, value]) => <div key={name} className="flex flex-col"><dt className="text-xs text-ink-3">{name}</dt><dd className="title text-lg tabular">{value}</dd></div>)}</dl>
        {w.last.length > 0 && <div role="img" aria-label={`Its last ${w.last.length} runs: ${w.last.filter(({ state }) => state === "failed").length} failed`} className="ml-auto flex h-10 items-end gap-0.5">
          {w.last.map(({ state, seconds }, i) => <i key={i} className={cn("w-1.5 rounded-t-[2px]", state === "failed" ? "bg-fail" : state === "done" ? "bg-mark" : "bg-mark-2")} style={{ height: `${Math.max(10, seconds / longest * 100)}%` }} />)}</div>}
      </div>
      <div className="mt-auto flex items-center gap-2 border-t border-border px-5 py-3">
        <span className="truncate text-xs text-ink-3">{w.latest ? `Last run ${when(w.latest.startedAt)}` : "Nothing has run yet"}</span>
        <span className="ml-auto flex gap-2">{!w.missing && <Button size="icon-sm" variant="ghost" aria-label={`${w.title}'s settings`} onClick={open("/settings")}><Settings2 /></Button>}
          {w.bytes > 0 && <CleanButton workspace={w} />}{!w.missing && <Button size="sm" variant="outline" onClick={open("/reels")}>Open</Button>}</span>
      </div>
    </article>
  );
}
