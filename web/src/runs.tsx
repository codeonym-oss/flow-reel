// The Runs page (GH-157): the run going on now, with its picture and Cancel; the runs waiting their turn; and every run that
// ended, found, filtered and grouped.
import { type ReactNode, useState } from "react";
import { CalendarDays, Group as GroupIcon } from "lucide-react";
import type { RunView } from "../../src/studio/api.ts";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Dot, Notice, PageHeader, Screen, Section, toneOf } from "@/components/studio";
import { Choice, NothingLeft, type Option, SearchBox, Segments, Toolbar } from "@/components/filters";
import { cn } from "@/lib/utils";
import { isGoing, label, nameOf, shown, size, took, when } from "./data.ts";
import { navigate, useSearch } from "./route.ts";
import { Actions, Phases, Stage, stepsOf, targetOf, useRunSocket } from "./run.tsx";
import { ENDINGS, type Ending, FROM, MAKINGS, PERIODS, type Period, RUN_GROUPS, type RunGroup, filterRuns, groupRuns, history, making } from "./runs.ts";
import { going } from "./shell.ts";
import { useStudio } from "./studio-data.tsx";

const PAGE = 60;
const TONES: Partial<Record<Ending, Option["tone"]>> = { done: "run", failed: "fail", resumable: "now" };

export function Runs() {
  const { runs, ready, error, titles, project } = useStudio();
  const [search, set] = useSearch();
  const [most, setMost] = useState(PAGE);
  const text = search.get("q") ?? "", ending = (search.get("ended") ?? "all") as Ending, period = (search.get("period") ?? "all") as Period;
  const kind = search.get("kind") ?? "", from = search.get("from") ?? "", by = (search.get("by") ?? "day") as RunGroup;
  const now = going(runs);
  const waiting = runs.filter((run) => run !== now?.run && isGoing(run)).sort((a, b) => Date.parse(a.startedAt) - Date.parse(b.startedAt));
  const filter = { text, making: kind, from, period };
  const found = filterRuns(runs, { ...filter, ending });
  const endings = (Object.keys(ENDINGS) as Ending[]).map((key): Option => ({ key: key === "all" ? "" : key, label: ENDINGS[key], count: filterRuns(runs, { ...filter, ending: key }).length, tone: TONES[key] }));
  return (
    <Screen className="gap-6">
      <PageHeader title="Runs" note={ready ? history(runs, "all").length : undefined} />
      {error && !ready && <Notice>{error}</Notice>}
      {!ready && !error && <Skeleton className="h-96 rounded-2xl" />}
      {now && <Now key={now.run.id} id={now.run.id} />}
      {waiting.length > 0 && <Section title="Waiting their turn" count={waiting.length}><RunTable runs={waiting} /></Section>}
      {ready && history(runs, "all").length > 0 && <div className="flex flex-col gap-4">
        <Toolbar>
          <SearchBox value={text} onChange={(q) => set({ q })} placeholder="Find a run" />
          <div className="flex flex-wrap items-center gap-1 sm:ml-auto">
            <Choice label="Kind" idle="" options={[["", "Any kind"], ...Object.entries(MAKINGS)]} value={kind} onChange={(key) => set({ kind: key })} />
            <Choice label="Started from" idle="" options={[["", "Anywhere"], ...Object.entries(FROM)]} value={from} onChange={(key) => set({ from: key })} />
            <Choice label="When" icon={CalendarDays} idle="all" options={PERIODS} value={period} onChange={(key) => set({ period: key === "all" ? undefined : key })} />
            <Choice label="Group" icon={GroupIcon} options={project ? Object.entries(RUN_GROUPS).filter(([key]) => key !== "workspace") as [string, string][] : RUN_GROUPS} value={by} onChange={(key) => set({ by: key === "day" ? undefined : key })} />
          </div>
        <div className="flex min-w-0 basis-full"><Segments label="How it ended" options={endings} value={ending === "all" ? "" : ending} onChange={(key) => set({ ended: key })} /></div>
        </Toolbar>
        {!found.length && <NothingLeft what="runs" clear={() => set({ q: undefined, ended: undefined, kind: undefined, from: undefined, period: undefined })} />}
        <div className="flex flex-col gap-8">
          {groupRuns(found.slice(0, most), by, titles).map(({ key, items }) => {
            const failed = items.filter(({ state }) => state === "failed").length;
            const table = <RunTable runs={items} dated={by !== "day"} named={by !== "script"} />;
            return key ? <Section key={key} title={by === "script" ? nameOf(key).title : key} count={items.length} description={failed ? `${failed} failed` : undefined}>{table}</Section> : <div key={key}>{table}</div>;
          })}
        </div>
        {found.length > most && <Button variant="outline" className="self-center" onClick={() => setMost(most + PAGE)}>Show {Math.min(PAGE, found.length - most)} more of {found.length - most}</Button>}
      </div>}
      {ready && !runs.length && <p className="py-16 text-center text-muted-foreground">No runs yet. Compose a script from Reels, or with <code>flow-reel compose</code>.</p>}
    </Screen>
  );
}

/** The run going on: what the run's own page shows at the top, with Cancel. */
function Now({ id }: { id: string }) {
  const { run, entries, live, pictures, command } = useRunSocket(id);
  if (!run) return null;
  return (
    <section aria-label="Going on now" className="panel overflow-hidden">
      <div className="flex flex-wrap items-center gap-3 px-5 py-4">
        <Dot tone={run.waiting ? "wait" : run.state === "held" ? "now" : "live"} />
        <h2 className="title min-w-0 truncate text-base"><a href={`/run/${run.id}`} className="hover:underline">{nameOf(run.script).title}</a></h2>
        <span className="text-ink-3 tabular">{run.id}</span>
        <div className="ml-auto flex items-center gap-2"><Actions run={run} command={command} /><Button size="sm" variant="outline" asChild><a href={`/run/${run.id}`}>Open</a></Button></div>
      </div>
      <div className="grid gap-5 px-5 pb-5 lg:grid-cols-[minmax(0,1fr)_260px]"><Stage run={run} steps={stepsOf(entries, run).length} pictures={live ? pictures : undefined} target={targetOf(entries)} /><Phases run={run} entries={entries} upright /></div>
    </section>
  );
}

const COLUMNS = "grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] md:grid-cols-[84px_minmax(0,1.4fr)_minmax(0,1.2fr)_128px_72px_72px]";
const clockOf = (iso: string) => new Date(iso).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });

/** Runs as rows: which, what it made, how it ended and why, when, how long, and its files. */
export function RunTable({ runs, dated = true, named = true }: { runs: RunView[]; dated?: boolean; named?: boolean }) {
  const { many, titles } = useStudio();
  return (
    <div className="panel overflow-hidden">
      <div aria-hidden className={cn("grid gap-x-5 border-b border-border px-5 py-2 text-xs text-ink-3", COLUMNS)}>
        <span className="max-md:hidden">Run</span><span>{named ? "Script" : "Kind"}</span><span>How it ended</span><span className="max-md:hidden">Started</span><span className="text-right max-md:hidden">Took</span><span className="text-right max-md:hidden">Files</span>
      </div>
      <ul className="divide-y divide-border">
        {runs.map((run) => {
          const what = making(run) === "reel" ? "Reel" : making(run) === "check" ? "Check" : run.kind === "gif" ? "GIF" : `${run.kind![0]!.toUpperCase()}${run.kind!.slice(1)} export`;
          const cell = (children: ReactNode, right = false) => <span className={cn("truncate text-muted-foreground tabular max-md:hidden", right && "text-right")}>{children}</span>;
          return (
            <li key={`${run.workspace}/${run.id}`} className={cn("grid cursor-pointer items-center gap-x-5 px-5 py-2.5 transition-colors hover:bg-accent/50", COLUMNS)}
              onClick={(event) => { if (!(event.target as Element).closest("a")) navigate(`/run/${run.id}`); }}>
              <a href={`/run/${run.id}`} className="truncate tabular hover:underline max-md:hidden">{run.id}</a>
              <span className="flex min-w-0 flex-col"><a href={`/run/${run.id}`} tabIndex={-1} className="truncate font-medium" title={run.script}>{named ? nameOf(run.script).title : what}</a>
                <span className="truncate text-xs text-ink-3"><span className="md:hidden">{run.id} · </span>{[named && what, many && titles.get(run.workspace), run.from && `from ${FROM[run.from].toLowerCase()}`.replace("from on save", "on save")].filter(Boolean).join(" · ")}</span></span>
              <span className="flex min-w-0 flex-col"><span className="flex items-center gap-2"><Dot tone={toneOf(shown(run))} /><span className="truncate">{ended(run)}</span></span>
                {(run.why || run.lost) && <span className={cn("truncate pl-4 text-xs", run.state === "failed" ? "text-fail" : "text-ink-3")} title={run.why ?? run.lost}>{run.why?.split("\n")[0] ?? `can't go on: ${run.lost}`}</span>}</span>
              {cell(dated ? when(run.startedAt) : clockOf(run.startedAt))}
              {cell(run.endedAt && took((Date.parse(run.endedAt) - Date.parse(run.startedAt)) / 1000), true)}
              {cell(run.files ? size(run.bytes) : "removed", true)}
            </li>);
        })}
      </ul>
    </div>
  );
}

function ended(run: RunView): string {
  if (isGoing(run)) return label(run).replace(/^./, (c) => c.toUpperCase());
  const word = { done: "Done", failed: "Failed", stopped: "Stopped", cancelled: "Cancelled" }[run.state as "done"] ?? run.state;
  return `${word}${run.phase && run.state !== "done" ? ` in ${run.phase}` : ""}${run.resume ? ", can go on" : ""}`;
}
