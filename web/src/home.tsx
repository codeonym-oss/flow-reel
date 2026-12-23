// Home (GH-156): what needs the person, one entry for each thing to do; the newest reel and the ones before it; how the last
// two weeks went; and what happened since they last looked. `/` opens it.
import { type ReactNode, useEffect, useState } from "react";
import { ChevronDown, Play } from "lucide-react";
import type { RunView, Seen, StartedRun, WorkspaceView } from "../../src/studio/api.ts";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Dot, More, PageHeader, Screen, Section, type Tone, toneOf } from "@/components/studio";
import { cn } from "@/lib/utils";
import { RunsPerDay } from "./charts.tsx";
import { CleanButton } from "./clean.tsx";
import { label, nameOf, plural, send, shown, size, when } from "./data.ts";
import { type Need, type NeedGroup, groupNeeds, happened, needs } from "./home.ts";
import { ReelPicture } from "./picture.tsx";
import { type ReelItem } from "./reels.ts";
import { AskCheck, ReelCard, keyOf, pathOf } from "./reels.tsx";
import { perDay } from "./runs.ts";
import { useStudio } from "./studio-data.tsx";

const SHOWN = 5;
const SHELF = 4;
const DAYS = 14;

export function Home() {
  const { reels, views, runs, workspaces, ready, chosen } = useStudio();
  const [open, setOpen] = useState(false);
  const all = needs(views, runs, workspaces), groups = groupNeeds(all);
  const made = reels.filter(({ script }) => script.reel).sort((a, b) => Date.parse(b.script.reel!.at) - Date.parse(a.script.reel!.at));
  const [newest, ...before] = made;
  if (!ready) return <Screen><Skeleton className="h-9 w-40" /><div className="grid gap-6 xl:grid-cols-2"><Skeleton className="aspect-video rounded-2xl" /><Skeleton className="rounded-2xl" /></div></Screen>;
  return (
    <Screen className="gap-10">
      <PageHeader title={chosen?.title ?? "Home"} note={all.length ? `${plural(all.length, "thing needs", "things need")} you` : "Nothing needs you"} />
      <div className={cn("grid gap-6", newest && "xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]")}>
        {newest && <Newest item={newest} />}
        <section aria-labelledby="needs-title" className="panel flex min-w-0 flex-col overflow-hidden">
          <div className="flex items-baseline gap-2 px-5 pt-4 pb-2"><h2 id="needs-title" className="title text-base">Needs you</h2>
            {all.length > groups.length && <span className="text-[0.8125rem] text-ink-3">{plural(groups.length, "thing")} to do</span>}</div>
          {groups.length ? <ul className="flex flex-col divide-y divide-border">{groups.slice(0, open ? groups.length : SHOWN).map((group) => <NeedRow key={group.key} group={group} />)}</ul>
            : <p className="flex flex-1 items-center justify-center px-5 py-12 text-muted-foreground">Every reel stands, and no run waits</p>}
          {groups.length > SHOWN && <button aria-expanded={open} onClick={() => setOpen(!open)} className="mt-auto flex h-10 items-center justify-center gap-1.5 border-t border-border text-[0.8125rem] text-muted-foreground hover:bg-accent/50 hover:text-foreground">
            {open ? "Show fewer" : `${groups.length - SHOWN} more`}<ChevronDown className={cn("size-3.5", open && "rotate-180")} /></button>}
        </section>
      </div>
      {before.length > 0 && <Section title="Made before" actions={<More href="/reels">All reels</More>}>
        <div className="grid gap-x-5 gap-y-8 sm:grid-cols-2 xl:grid-cols-4">{before.slice(0, SHELF).map((item) => <ReelCard key={keyOf(item)} item={item} />)}</div>
      </Section>}
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <Section title="Last two weeks" actions={<More href="/activity">Activity</More>}><div className="panel p-5"><RunsPerDay days={perDay(runs, DAYS)} height={200} /></div></Section>
        <Happened />
      </div>
    </Screen>
  );
}

/** The newest reel, as large as the page allows. */
function Newest({ item }: { item: ReelItem }) {
  const { many } = useStudio();
  const { script, workspace } = item, { title } = nameOf(script.name), reel = script.reel!;
  return (
    <a href={pathOf(item)} aria-label={`Watch ${script.name}`} className="group/new relative block overflow-hidden rounded-2xl bg-[#0d0e11] text-[#f3f3ee] shadow-lift-sm">
      <ReelPicture item={item} className="[&>.frame-chip]:hidden" />
      <div className="flex items-center gap-4 px-5 py-4">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[#ffd400] text-[#0a0a0a]"><Play className="size-4 translate-x-px fill-current" aria-hidden /></span>
        <span className="flex min-w-0 flex-1 flex-col"><span className="title truncate text-lg leading-6">{title}</span>
          <span className="truncate text-[0.8125rem] text-[#aeaea8]">Newest reel, {when(reel.at)}{many && ` · ${workspace.title}`}</span></span>
        <span className="shrink-0 text-right text-[0.8125rem] text-[#aeaea8] tabular max-sm:hidden">{Math.floor(reel.ms / 60000)} min {Math.round(reel.ms / 1000) % 60} s<br />{plural(reel.steps, "step")}</span>
      </div>
    </a>
  );
}

const KIND: Record<Need["kind"], [string, Tone]> = {
  held: ["Waits for you", "now"], failed: ["Failed", "fail"], stopped: ["Stopped", "now"], changed: ["Script changed", "now"], app: ["App changed", "now"], clean: ["Disk", "muted"],
};
const itemsOf = (group: NeedGroup): ReelItem[] => group.needs.flatMap((need) => ("item" in need ? [need.item] : []));

/** One thing to do: what, why, and the action that answers it; the reels it is about unfold. */
function NeedRow({ group }: { group: NeedGroup }) {
  const { many, titles, toast, refresh, start, starting } = useStudio();
  const [working, setWorking] = useState(false);
  const [open, setOpen] = useState(false);
  const [asking, setAsking] = useState(false);
  const [word, tone] = KIND[group.kind];
  const first = group.needs[0]!, items = itemsOf(group), several = group.needs.length > 1;
  const run: RunView | undefined = "run" in first ? first.run : undefined;
  const resume = async (one: RunView) => {
    setWorking(true);
    try { await send<StartedRun>("/api/runs/resume", { run: one.id }); toast(`${one.id} goes on.`); refresh(); } catch (error) { toast((error as Error).message); }
    setWorking(false);
  };
  const clean = group.kind === "clean" ? (first as { workspace: WorkspaceView }).workspace : undefined;
  const title: ReactNode = clean ? `${size(clean.bytes)} of run files` : several ? plural(group.needs.length, "reel")
    : items[0] ? <a href={pathOf(items[0])} className="hover:underline">{nameOf(items[0].script.name).title}</a> : <a href={`/run/${run!.id}`} className="hover:underline">{nameOf(run!.script).title}</a>;
  const why = clean ? "Its history and reels stay" : group.kind === "stopped" ? `${run!.id} stopped${run!.phase ? ` in ${run!.phase}` : ""}, and can go on` : group.kind === "held" ? `${run!.id} waits for you` : group.cause;
  const action = clean ? <CleanButton workspace={clean} /> : group.kind === "held" ? <Button size="sm" variant="now" asChild><a href={`/run/${run!.id}`}>Open</a></Button>
    : run?.resume && !several ? <Button size="sm" variant="outline" disabled={working} onClick={() => void resume(run)}>Resume</Button>
    : group.kind === "changed" ? <Button size="sm" variant="outline" disabled={starting} onClick={() => void start(items)}>Recompose</Button>
    : group.kind === "app" && several ? <Button size="sm" variant="outline" disabled={starting} onClick={() => setAsking(true)}>Check again</Button>
    : <Button size="sm" variant="outline" asChild><a href={`/run/${run!.id}`}>See why</a></Button>;
  return (
    <li className="flex flex-col">
      <div className="flex items-center gap-4 px-5 py-3">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="flex items-center gap-2 text-xs text-muted-foreground"><Dot tone={tone} /><span className="whitespace-nowrap">{word}</span>{many && <span className="truncate text-ink-3">{titles.get(group.workspace)}</span>}</span>
          <span className="truncate font-medium">{title}</span>
          <span className="truncate text-[0.8125rem] text-muted-foreground" title={run?.why ?? undefined}>{why}</span>
        </div>
        {several && items.length > 0 && <Button size="icon-sm" variant="ghost" aria-expanded={open} aria-label={open ? "Hide the reels" : "Show the reels"} onClick={() => setOpen(!open)}><ChevronDown className={cn(open && "rotate-180")} /></Button>}
        {action}
      </div>
      {open && <ul className="flex flex-col pb-2">{group.needs.map((need) => "item" in need && <li key={keyOf(need.item)} className="flex items-center gap-3 px-5 py-1.5">
        <ReelPicture item={need.item} still className="h-6 w-11 shrink-0 rounded" /><a href={pathOf(need.item)} className="min-w-0 flex-1 truncate hover:underline">{nameOf(need.item.script.name).title}</a>
        {"run" in need && <a href={`/run/${need.run.id}`} className="text-xs text-ink-3 hover:text-foreground">See why</a>}</li>)}</ul>}
      <AskCheck items={asking ? items : undefined} close={() => setAsking(false)} />
    </li>
  );
}

function Happened() {
  const { runs, titles, many } = useStudio();
  const [seen, setSeen] = useState<Seen>();
  useEffect(() => { send<Seen>("/api/seen", {}).then(setSeen, () => setSeen({})); }, []);
  const list = seen ? happened(runs, seen.home, 6) : [], fresh = list.filter(({ fresh }) => fresh).length;
  return (
    <Section title="What happened" description={fresh > 0 ? `${fresh} new since you last looked` : undefined} actions={<More href="/runs">All runs</More>}>
      <div className="panel overflow-hidden">
        {seen && !list.length && <p className="px-5 py-12 text-center text-muted-foreground">Nothing has run yet</p>}
        <ol className="flex flex-col divide-y divide-border">
          {list.map(({ run, what, at, fresh }) => (
            <li key={`${run.workspace}/${run.id} ${what}`}>
              <a href={`/run/${run.id}`} className="grid h-13 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 px-5 transition-colors hover:bg-accent/50">
                <span className="flex min-w-0 flex-col"><span className={cn("truncate", fresh && "font-medium")}>{nameOf(run.script).title}</span>
                  <span className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground"><Dot tone={what === "started" ? "muted" : toneOf(shown(run))} />
                    <span className="truncate">{what === "started" ? `${run.kind ?? "Compose"} started`.replace(/^./, (c) => c.toUpperCase()) : `${run.kind === "check" ? "Check" : run.kind ? "Export" : "Compose"} ${label(run)}`}{many && ` · ${titles.get(run.workspace)}`}</span></span></span>
                <span className="text-xs whitespace-nowrap text-ink-3 tabular">{when(at)}</span>
              </a>
            </li>))}
        </ol>
      </div>
    </Section>
  );
}
