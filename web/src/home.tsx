// Home (GH-156): what needs the person, the reels made lately, what happened since they last looked, and, folded, how the
// reels are doing. `/` opens it.
import { useEffect, useState } from "react";
import { Activity, ChevronDown, Clapperboard, Inbox, ShieldCheck, Sparkles } from "lucide-react";
import type { CleanPreview, Cleaned, RunView, ScriptsView, Seen, StartedRun, WorkspaceView } from "../../src/studio/api.ts";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Figure, PageHeader, Screen, Section, StateBadge, toneOf } from "@/components/studio";
import { cn } from "@/lib/utils";
import { label, send, shown, size, took, when } from "./data.ts";
import { groupReels } from "./reels.ts";
import { type Need, checkSummary, checkWords, happened, needs, trends } from "./home.ts";
import { ReelCard } from "./reels.tsx";

const SHOWN = 3;

export interface Lists { reels?: ScriptsView[]; runs?: RunView[]; workspaces?: WorkspaceView[]; refresh: () => void }

export function Home({ lists, project, toast }: { lists: Lists; project: string; toast: (text: string) => void }) {
  const [seen, setSeen] = useState<Seen>();
  useEffect(() => { send<Seen>("/api/seen", {}).then(setSeen, () => setSeen({})); }, []);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const reels = lists.reels ?? [];
  const runs = (lists.runs ?? []).filter((run) => !project || run.workspace === project);
  const workspaces = (lists.workspaces ?? []).filter(({ id }) => !project || id === project);
  const all = needs(reels, runs, workspaces);
  const titles = new Map((lists.workspaces ?? []).map(({ id, title }) => [id, title]));
  const many = workspaces.length > 1;
  const compose = async (workspace: string, name: string) => {
    setBusy(true);
    try { toast(`${(await send<StartedRun>("/api/runs", { workspace, name })).id} started.`); } catch (error) { toast((error as Error).message); }
    setBusy(false);
    lists.refresh();
  };
  const { others, needYou } = groupReels(reels);
  const made = [...needYou, ...others].filter(({ script }) => script.reel)
    .sort((a, b) => Date.parse(b.script.reel!.at) - Date.parse(a.script.reel!.at)).slice(0, 4);
  const checks = workspaces.flatMap((workspace) => { const summary = checkSummary(workspace, runs); return summary ? [{ workspace, summary }] : []; });
  return (
    <Screen>
      <PageHeader title="Home" description={lists.runs ? all.length ? `${all.length} ${all.length === 1 ? "thing needs" : "things need"} you` : "Nothing needs you" : " "} />
      {all.length > 0 && <Card className="gap-0 overflow-hidden py-0" aria-labelledby="needs-title">
        <div className="flex items-center gap-2 border-b border-border px-4 py-2.5">
          <Inbox className="size-4 text-ink-3" aria-hidden />
          <h2 id="needs-title" className="text-sm font-semibold">Needs you</h2>
          <Badge variant="now" className="h-5 px-1.5 font-mono tabular">{all.length}</Badge>
        </div>
        <ul className="divide-y divide-border">
          {all.slice(0, open ? all.length : SHOWN).map((need) => <NeedRow key={keyOf(need)} need={need} many={many} titles={titles} busy={busy}
            compose={compose} toast={toast} refresh={lists.refresh} />)}
        </ul>
        {all.length > SHOWN && <button aria-expanded={open} onClick={() => setOpen(!open)}
          className="flex h-9 items-center justify-center gap-1.5 border-t border-border text-xs text-muted-foreground hover:bg-accent/50 hover:text-foreground">
          {open ? "Show fewer" : `${all.length - SHOWN} more`}<ChevronDown className={cn("size-3.5 transition-transform", open && "rotate-180")} />
        </button>}
      </Card>}
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_400px]">
        <div className="flex min-w-0 flex-col gap-6">
          <Section title="Made lately" icon={Clapperboard} actions={<a className="text-xs text-muted-foreground hover:text-foreground" href="/reels">Every reel →</a>}>
            {made.length ? <div className="grid gap-4 sm:grid-cols-2">
              {made.map((item) => <ReelCard key={`${item.workspace.id}/${item.script.name}`} item={item} many={many} busy={busy}
                compose={() => compose(item.workspace.id, item.script.name)} />)}
            </div> : lists.reels && <Empty className="border border-dashed border-border">
              <EmptyHeader>
                <EmptyMedia variant="icon"><Clapperboard /></EmptyMedia>
                <EmptyTitle>No reels yet</EmptyTitle>
                <EmptyDescription>Ask your agent for a reel of a feature, or open a script from Reels.</EmptyDescription>
              </EmptyHeader>
            </Empty>}
          </Section>
          <Doing reels={reels} runs={runs} />
        </div>
        <div className="flex min-w-0 flex-col gap-6">
          <Happened runs={runs} seen={seen} titles={titles} many={many} />
          {checks.length > 0 && <Section title="Last checks" icon={ShieldCheck}>
            <Card className="gap-0 py-0">
              <ul className="divide-y divide-border">
                {checks.map(({ workspace, summary }) => (
                  <li key={workspace.id} className="flex flex-col gap-0.5 px-4 py-3 text-sm">
                    <span className="flex items-center gap-2 text-xs text-muted-foreground">{many && <b className="font-medium text-foreground">{workspace.title}</b>}<span className="font-mono">{when(summary.at)}</span></span>
                    <span className={summary.failed.length ? "text-fail" : undefined}>{checkWords(summary)}</span>
                  </li>
                ))}
              </ul>
            </Card>
          </Section>}
        </div>
      </div>
    </Screen>
  );
}

const keyOf = (need: Need) => need.kind === "clean" ? `clean ${need.workspace.id}` : need.kind === "stopped" || need.kind === "held" ? `${need.kind} ${need.run.id}`
  : `${need.kind} ${need.item.workspace.id}/${need.item.script.name}`;

/** One thing that needs the person: its state, what, and the one action that answers it. */
function Row({ state, tone, children, action }: { state: string; tone: Parameters<typeof StateBadge>[0]["tone"]; children: React.ReactNode; action: React.ReactNode }) {
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:flex-nowrap">
      <span className="flex w-28 shrink-0"><StateBadge tone={tone}>{state}</StateBadge></span>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">{children}</div>
      <div className="flex shrink-0 items-center gap-2">{action}</div>
    </li>
  );
}

function NeedRow({ need, many, titles, busy, compose, toast, refresh }: {
  need: Need; many: boolean; titles: Map<string, string>; busy: boolean; compose: (workspace: string, name: string) => void;
  toast: (text: string) => void; refresh: () => void;
}) {
  const [working, setWorking] = useState(false);
  const resume = async (run: RunView) => {
    setWorking(true);
    try { await send<StartedRun>("/api/runs/resume", { run: run.id }); toast(`${run.id} goes on.`); refresh(); } catch (error) { toast((error as Error).message); }
    setWorking(false);
  };
  const where = (workspace: string) => many ? <span className="text-muted-foreground"> · {titles.get(workspace)}</span> : null;
  const why = (text?: string) => text && <span className="truncate font-mono text-xs text-fail" title={text}>{text.split("\n")[0]}</span>;
  if (need.kind === "clean") return <CleanRow workspace={need.workspace} toast={toast} refresh={refresh} />;
  if (need.kind === "held") {
    const { run } = need;
    return <Row state="Held" tone="now" action={<Button size="sm" variant="brand" asChild><a href={`/run/${run.id}`}>Open</a></Button>}>
      <span className="truncate"><a className="font-mono text-xs hover:underline" href={`/run/${run.id}`}>{run.id}</a> <b className="font-medium">{run.script}</b> waits for you{where(run.workspace)}</span>
    </Row>;
  }
  if (need.kind === "stopped") {
    const { run } = need;
    return <Row state="Stopped" tone="now" action={<Button size="sm" variant="brand" disabled={working} onClick={() => resume(run)}>Resume from {run.resume}</Button>}>
      <span className="truncate"><a className="font-mono text-xs hover:underline" href={`/run/${run.id}`}>{run.id}</a> <b className="font-medium">{run.script}</b> stopped {run.phase ? `while ${run.phase}ing` : ""}{where(run.workspace)}</span>
    </Row>;
  }
  const { item } = need;
  const page = `/reels/${item.workspace.slug}/${item.script.name}`;
  if (need.kind === "failed") {
    const { run } = need;
    return <Row state="Failed" tone="fail" action={run.resume ? <Button size="sm" variant="brand" disabled={working} onClick={() => resume(run)}>Resume from {run.resume}</Button>
      : <Button size="sm" variant="outline" asChild><a href={`/run/${run.id}`}>See why</a></Button>}>
      <span className="truncate"><a className="font-medium hover:underline" href={page}>{item.script.name}</a>{where(item.workspace.id)}</span>{why(run.why)}
    </Row>;
  }
  if (need.kind === "app") {
    const { run } = need;
    return <Row state="App changed" tone="now" action={<Button size="sm" variant="outline" asChild><a href={`/run/${run.id}`}>See why</a></Button>}>
      <span className="truncate"><a className="font-medium hover:underline" href={page}>{item.script.name}</a>{where(item.workspace.id)}</span>{why(run.why)}
    </Row>;
  }
  return <Row state="Changed" tone="now" action={<Button size="sm" variant="brand" disabled={busy} onClick={() => compose(item.workspace.id, item.script.name)}>Recompose</Button>}>
    <span className="truncate"><a className="font-medium hover:underline" href={page}>{item.script.name}</a>{where(item.workspace.id)}</span>
    <span className="text-xs text-muted-foreground">Its script changed since the reel</span>
  </Row>;
}

/** Clean: what would go, then a yes. */
function CleanRow({ workspace: w, toast, refresh }: { workspace: WorkspaceView; toast: (text: string) => void; refresh: () => void }) {
  const [asking, setAsking] = useState<CleanPreview>();
  const [busy, setBusy] = useState(false);
  const ask = async () => {
    setBusy(true);
    try { setAsking(await (await fetch(`/api/clean?workspace=${encodeURIComponent(w.id)}`)).json() as CleanPreview); }
    catch { toast("The studio doesn't answer."); }
    setBusy(false);
  };
  const remove = async () => {
    setBusy(true);
    try {
      const cleaned = await send<Cleaned>("/api/clean", { workspace: w.id });
      toast(cleaned.runs ? `Removed ${size(cleaned.bytes)} from ${w.title}. Its runs stay listed.` : `Nothing to remove from ${w.title}.`);
    } catch (error) { toast((error as Error).message); }
    setAsking(undefined);
    setBusy(false);
    refresh();
  };
  return (
    <Row state="Clean" tone="muted" action={<Button size="sm" variant="outline" disabled={busy} onClick={ask}>Clean…</Button>}>
      <b className="truncate font-medium">{w.title}</b>
      <span className="text-xs text-muted-foreground">{size(w.bytes)} of run files; the history and the reels stay</span>
      <AlertDialog open={!!asking} onOpenChange={(open) => { if (!open) setAsking(undefined); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{asking?.runs ? `Remove ${size(asking.bytes)} from ${w.title}?` : "Nothing to remove"}</AlertDialogTitle>
            <AlertDialogDescription>{asking?.runs
              ? `The files of ${asking.runs === 1 ? "1 finished run" : `${asking.runs} finished runs`} go. The runs stay listed, and the reels stay. This can't be undone.`
              : "The runs with files can still go on, so they keep them."}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            {asking?.runs ? <>
              <AlertDialogCancel>Keep</AlertDialogCancel>
              <AlertDialogAction variant="destructive" disabled={busy} onClick={(event) => { event.preventDefault(); void remove(); }}>Remove {size(asking.bytes)}</AlertDialogAction>
            </> : <AlertDialogCancel>OK</AlertDialogCancel>}
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Row>
  );
}

function Happened({ runs, seen, titles, many }: { runs: RunView[]; seen?: Seen; titles: Map<string, string>; many: boolean }) {
  const list = seen ? happened(runs, seen.home) : [];
  const fresh = list.filter(({ fresh }) => fresh).length;
  return (
    <Section title="What happened" icon={Activity} description={fresh > 0 ? `${fresh} new since you last looked` : undefined}
      actions={<a className="text-xs text-muted-foreground hover:text-foreground" href="/runs">Every run →</a>}>
      <Card className="gap-0 py-0">
        {seen && !list.length && <p className="px-4 py-6 text-center text-sm text-muted-foreground">No runs yet: ask your agent for a reel, or compose a script.</p>}
        <ol className="flex flex-col py-1">
          {list.map(({ run, what, at, fresh }) => (
            <li key={`${run.workspace}/${run.id} ${what}`}>
              <a href={`/run/${run.id}`} className="grid grid-cols-[8px_minmax(0,1fr)_auto] items-center gap-x-3 px-4 py-2 transition-colors hover:bg-accent/50">
                <span aria-label={fresh ? "new" : undefined} className={cn("size-1.5 rounded-full", fresh ? "bg-you" : "bg-transparent")} />
                <span className="flex min-w-0 flex-col">
                  <span className="truncate text-sm"><span className="font-medium">{run.script}</span>{many && <span className="text-muted-foreground"> · {titles.get(run.workspace)}</span>}</span>
                  <span className="flex min-w-0 items-center gap-2 overflow-hidden text-xs text-muted-foreground">
                    <span className="shrink-0 font-mono">{run.id}</span>
                    {what === "started" ? <Badge variant="outline" className="h-4.5 min-w-0 px-1 text-2xs font-normal text-muted-foreground"><span className="truncate">started{run.from ? ` · ${run.from}` : ""}</span></Badge>
                      : <StateBadge tone={toneOf(shown(run))} className="h-4.5 px-1 text-2xs">{label(run)}</StateBadge>}
                  </span>
                </span>
                <span className="pl-2 font-mono text-2xs whitespace-nowrap text-muted-foreground tabular">{when(at)}</span>
              </a>
            </li>
          ))}
        </ol>
      </Card>
    </Section>
  );
}

/** Folded: the reels' states, runs per day and the median time to a reel, over 14 days. */
function Doing({ reels, runs }: { reels: ScriptsView[]; runs: RunView[] }) {
  const t = trends(reels, runs);
  const most = Math.max(1, ...t.perDay);
  return (
    <Collapsible className="group/doing rounded-xl border border-border bg-card">
      <CollapsibleTrigger className="flex w-full items-center gap-3 px-4 py-3 text-left">
        <Sparkles className="size-4 text-ink-3" aria-hidden />
        <span className="flex flex-col">
          <span className="text-sm font-semibold">How the reels are doing</span>
          <span className="text-xs text-muted-foreground">The last 14 days</span>
        </span>
        <ChevronDown className="ml-auto size-4 text-ink-3 transition-transform group-data-[state=open]/doing:rotate-180" aria-hidden />
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="grid grid-cols-2 divide-x divide-y divide-border border-t border-border sm:grid-cols-4 sm:divide-y-0">
          <Figure label="Fine" value={t.others} />
          <Figure label="Need you" value={t.needYou} />
          <Figure label="No reel yet" value={t.noReel} />
          <Figure label="Median to a reel" value={t.medianSeconds === undefined ? "—" : took(t.medianSeconds)} />
        </div>
        <div className="border-t border-border px-4 pt-4 pb-3">
          <div className="flex h-24 items-end gap-1.5" role="img" aria-label={`Runs per day over 14 days, today last: ${t.perDay.join(", ")}`}>
            {t.perDay.map((n, i) => (
              <div key={i} title={`${n} run${n === 1 ? "" : "s"}`} className="flex h-full flex-1 items-end">
                <div className={cn("w-full rounded-sm", i === t.perDay.length - 1 ? "bg-you" : "bg-ink-3/40")} style={{ height: `${Math.max(n ? 6 : 2, (n / most) * 100)}%` }} />
              </div>
            ))}
          </div>
          <div className="mt-2 flex justify-between font-mono text-2xs text-muted-foreground"><span>14 days ago</span><span>today</span></div>
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}
