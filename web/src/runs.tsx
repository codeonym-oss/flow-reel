// The Runs page (GH-157): the run going on now, with its picture and Cancel; the runs waiting their turn; every run that
// ended, by how it ended and how it was started; and, folded, today's turns at heavy work and where a run's time goes.
import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, Clock, History as HistoryIcon, Radio, TrendingUp } from "lucide-react";
import type { RunView, TurnView, WorkspaceView } from "../../src/studio/api.ts";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Notice, PageHeader, Screen, Section, StateBadge, toneOf } from "@/components/studio";
import { cn } from "@/lib/utils";
import { isGoing, label, shown, size, took, usePolled, when } from "./data.ts";
import { useProject } from "./project.ts";
import { navigate } from "./route.ts";
import { Actions, Phases, Stage, stepsOf, targetOf, useRunSocket } from "./run.tsx";
import { ENDINGS, type Ending, history, timeSpent } from "./runs.ts";
import { going } from "./shell.ts";

/** How many phases a run has: a check has one (GH-168). */
const phases = (run: RunView) => (run.kind ? 1 : 5);
const FROM: Record<NonNullable<RunView["from"]>, string> = { terminal: "terminal", studio: "studio", save: "on save", schedule: "schedule" };
const DOING: Record<string, string> = { record: "Recording", voice: "Voicing", plan: "Planning", render: "Rendering", publish: "Publishing" };
const midnight = () => { const day = new Date(); day.setHours(0, 0, 0, 0); return day.getTime(); };

export function Runs({ toast }: { toast: (text: string) => void }) {
  const project = useProject();
  const list = usePolled<WorkspaceView[]>("/api/workspaces");
  const all = usePolled<RunView[]>("/api/runs");
  const runs = (all.data ?? []).filter((run) => !project || run.workspace === project);
  const workspaces = (list.data ?? []).filter(({ id }) => !project || id === project);
  const titles = new Map((list.data ?? []).map(({ id, title }) => [id, title]));
  const now = going(runs);
  const waiting = runs.filter((run) => run !== now?.run && isGoing(run)).sort((a, b) => Date.parse(a.startedAt) - Date.parse(b.startedAt));
  return (
    <Screen>
      <PageHeader title="Runs"
        description={all.data ? `${now ? `1 going on${waiting.length ? `, ${waiting.length} waiting` : ""}` : "None going on"} · ${history(runs, "all").length} ended` : " "}
        actions={<span className="hidden max-w-xs text-right text-xs text-muted-foreground lg:block">Runs started in a terminal, by an agent or on save show up here as they start.</span>} />
      {all.error && !all.data && <Notice>{all.error}</Notice>}
      {now && <Now key={now.run.id} id={now.run.id} toast={toast} />}
      {waiting.length > 0 && <Section title="Waiting their turn" count={waiting.length} icon={Clock}>
        <Card className="gap-0 py-0">
          <ul className="divide-y divide-border">
            {waiting.map((run) => (
              <li key={run.id}>
                <a href={`/run/${run.id}`} className="flex items-center gap-3 px-4 py-2.5 text-sm hover:bg-accent/50">
                  <span className="font-mono text-xs">{run.id}</span>
                  <span className="truncate font-medium">{run.script}</span>
                  <StateBadge tone={toneOf(shown(run))}>{label(run)}</StateBadge>
                  <span className="ml-auto font-mono text-2xs text-muted-foreground">{when(run.startedAt)}</span>
                </a>
              </li>))}
          </ul>
        </Card>
      </Section>}
      <History runs={runs} titles={titles} many={!project} />
      <Trends workspaces={workspaces} project={project} />
    </Screen>
  );
}

/** The run going on: what the run's own page shows at the top, with Cancel. */
function Now({ id, toast }: { id: string; toast: (text: string) => void }) {
  const { run, entries, live, pictures, command } = useRunSocket(id);
  if (!run) return null;
  return (
    <Card className="gap-0 overflow-hidden py-0">
      <div className="flex flex-wrap items-center gap-3 border-b border-border px-4 py-3">
        <Radio className="size-4 text-run-ink" aria-hidden />
        <h2 className="text-sm font-semibold"><a href={`/run/${run.id}`} className="font-mono hover:underline">{run.id}</a></h2>
        <span className="text-sm text-muted-foreground">{run.script}{run.phase ? ` · ${DOING[run.phase] ?? run.phase}` : ""}</span>
        <div className="ml-auto flex items-center gap-2">
          <Button size="sm" variant="outline" asChild><a href={`/run/${run.id}`}>Watch</a></Button>
          <Actions run={run} command={command} toast={toast} />
        </div>
      </div>
      <div className="grid gap-4 p-4 lg:grid-cols-[minmax(0,1fr)_280px]">
        <Stage run={run} steps={stepsOf(entries, run).length} pictures={live ? pictures : undefined} target={targetOf(entries)} />
        <Phases run={run} />
      </div>
    </Card>
  );
}

function History({ runs, titles, many }: { runs: RunView[]; titles: Map<string, string>; many: boolean }) {
  const [ending, setEnding] = useState<Ending>("all");
  const rows = history(runs, ending);
  const open = (run: RunView) => `/run/${run.id}`;
  return (
    <Section title="History" icon={HistoryIcon} actions={
      <ToggleGroup type="single" variant="outline" size="sm" value={ending} onValueChange={(one) => { if (one) setEnding(one as Ending); }} aria-label="How it ended">
        {(Object.keys(ENDINGS) as Ending[]).map((one) => <ToggleGroupItem key={one} value={one} className="px-2.5 text-xs">{ENDINGS[one]}</ToggleGroupItem>)}
      </ToggleGroup>}>
      <Card className="gap-0 overflow-hidden py-0">
        <Table className="min-w-[880px]">
          <TableHeader className="bg-muted/40">
            <TableRow className="hover:bg-transparent">
              {["Run", "Script", "How it ended", "Phases", "Started", "Took", "Files"].map((h) =>
                <TableHead key={h} className={cn("h-9 eyebrow", (h === "Took" || h === "Files") && "text-right")}>{h}</TableHead>)}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((run) => (
              <TableRow key={`${run.workspace}/${run.id}`} className="cursor-pointer"
                onClick={(event) => { if (!(event.target as Element).closest("a")) navigate(open(run)); }}>
                <TableCell className="font-mono text-xs"><a href={open(run)} className="hover:underline">{run.id}</a></TableCell>
                <TableCell>
                  <span className="font-medium">{run.script}</span>{run.kind && <span className="text-xs text-muted-foreground"> · {run.kind}</span>}
                  {many && <div className="text-xs text-muted-foreground">{titles.get(run.workspace)}</div>}
                </TableCell>
                <TableCell className="max-w-80 whitespace-normal">
                  <StateBadge tone={toneOf(shown(run))}>{label(run)}{run.phase && run.state !== "done" ? ` · in ${run.phase}` : ""}</StateBadge>
                  {run.why && <div className={cn("mt-1 truncate font-mono text-2xs", run.state === "failed" ? "text-fail" : "text-muted-foreground")} title={run.why}>{run.why.split("\n")[0]}</div>}
                  {run.lost && <div className="mt-1 truncate font-mono text-2xs text-muted-foreground">can't go on: {run.lost}</div>}
                </TableCell>
                <TableCell>
                  <span className="flex gap-1" role="img" aria-label={`${run.finished} of ${phases(run)} phases`}>
                    {Array.from({ length: phases(run) }, (_, i) => <i key={i} className={cn("h-1.5 w-4 rounded-full",
                      i < run.finished ? "bg-run" : i === run.finished && run.state === "failed" ? "bg-fail" : "bg-rule")} />)}
                  </span>
                </TableCell>
                <TableCell><span className="font-mono text-xs">{when(run.startedAt)}</span>{run.from && <div className="text-2xs text-muted-foreground">from the {FROM[run.from]}</div>}</TableCell>
                <TableCell className="text-right font-mono text-xs tabular">{run.endedAt ? took((Date.parse(run.endedAt) - Date.parse(run.startedAt)) / 1000) : ""}</TableCell>
                <TableCell className="text-right font-mono text-xs tabular">{run.files ? size(run.bytes) : <span className="text-muted-foreground">removed</span>}</TableCell>
              </TableRow>
            ))}
            {!rows.length && <TableRow className="hover:bg-transparent"><TableCell colSpan={7} className="py-8 text-center text-muted-foreground">
              {runs.length ? "No run ended this way." : "No runs yet: make a reel from Reels, or with flow-reel compose."}</TableCell></TableRow>}
          </TableBody>
        </Table>
      </Card>
    </Section>
  );
}

/** Folded: today's turns at heavy work, and how long each heavy phase takes and waits. */
function Trends({ workspaces, project }: { workspaces: WorkspaceView[]; project: string }) {
  const since = useMemo(() => new Date(midnight()).toISOString(), []);
  const { data } = usePolled<TurnView[]>(`/api/today?since=${encodeURIComponent(since)}`);
  const turns = data?.filter((turn) => !project || turn.workspace === project);
  const spent = timeSpent(turns ?? []);
  return (
    <Collapsible className="group/trends rounded-xl border border-border bg-card">
      <CollapsibleTrigger className="flex w-full items-center gap-3 px-4 py-3 text-left">
        <TrendingUp className="size-4 text-ink-3" aria-hidden />
        <span className="flex flex-col">
          <span className="text-sm font-semibold">Trends</span>
          <span className="text-xs text-muted-foreground">Today's heavy work, and where a run's time goes</span>
        </span>
        <ChevronDown className="ml-auto size-4 text-ink-3 transition-transform group-data-[state=open]/trends:rotate-180" aria-hidden />
      </CollapsibleTrigger>
      <CollapsibleContent className="flex flex-col gap-4 border-t border-border p-4">
        <Today workspaces={workspaces} turns={turns} />
        {spent.length > 0 && <div className="overflow-hidden rounded-lg border border-border">
          <Table>
            <TableHeader className="bg-muted/40"><TableRow className="hover:bg-transparent">
              {["Phase", "Turns today", "One takes", "Waited for it"].map((h) => <TableHead key={h} className="h-9 eyebrow">{h}</TableHead>)}
            </TableRow></TableHeader>
            <TableBody>{spent.map((one) => <TableRow key={one.phase}>
              <TableCell>{DOING[one.phase] ?? one.phase}</TableCell>
              <TableCell className="font-mono text-xs tabular">{one.turns}</TableCell>
              <TableCell className="font-mono text-xs tabular">{took(one.seconds)}</TableCell>
              <TableCell className="font-mono text-xs tabular">{one.waited ? took(one.waited) : "no wait"}</TableCell>
            </TableRow>)}</TableBody>
          </Table>
        </div>}
      </CollapsibleContent>
    </Collapsible>
  );
}

/** Today: each workspace's turns at heavy work since midnight, on one line each, and all of them on the first. */
function Today({ workspaces, turns }: { workspaces: WorkspaceView[]; turns?: TurnView[] }) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(900);
  useEffect(() => {
    const seen = new ResizeObserver(([entry]) => setWidth(Math.max(640, Math.floor(entry!.contentRect.width))));
    if (box.current) seen.observe(box.current);
    return () => seen.disconnect();
  }, []);
  const now = Date.now();
  const rows = [{ id: "", title: "Heavy work" }, ...workspaces.filter(({ id }) => turns?.some((turn) => turn.workspace === id))];
  const first = Math.min(now - 3600_000, ...(turns ?? []).map(({ from }) => Date.parse(from)));
  const start = Math.max(midnight(), Math.floor(first / 3600_000) * 3600_000);
  const end = Math.ceil((now + 1) / 3600_000) * 3600_000;
  const left = 150, right = 16, top = 22, height = 30;
  const x = (t: number) => left + (t - start) / (end - start) * (width - left - right);
  const hours: number[] = [];
  for (let t = start; t <= end; t += 3600_000) hours.push(t);
  const every = Math.ceil(48 / (x(start + 3600_000) - x(start)));
  const going = turns?.find((turn) => !turn.to && turn.kind === "turn");
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h3 className="text-sm font-medium">Today</h3>
        <span className="text-xs text-muted-foreground">Turns at heavy work: recordings, renders and local voices, one at a time</span>
        {going && <span className="ml-auto font-mono text-xs text-now">now: {going.run} {going.phase === "record" ? "records" : going.phase === "render" ? "renders" : "voices"}</span>}
      </div>
      <div className="overflow-x-auto" ref={box}>
        {turns && !turns.length ? <p className="py-4 text-sm text-muted-foreground">No heavy work today yet.</p> :
          <svg width={width} height={top + rows.length * height + 4} role="img" aria-label="Today's turns at heavy work" className="font-mono">
            {hours.map((t) => <g key={t}>
              <line x1={x(t)} x2={x(t)} y1={top - 4} y2={top + rows.length * height} stroke="var(--rule-2)" />
              {t < end && (t - start) / 3600_000 % every === 0 && <text x={x(t) + 3} y="12" className="fill-ink-3 text-[10px]">
                {new Date(t).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" })}</text>}
            </g>)}
            <line x1={x(now)} x2={x(now)} y1={top - 6} y2={top + rows.length * height} stroke="var(--now)" strokeWidth="1.5" />
            {rows.map((row, i) => <g key={row.id}>
              <text x="0" y={top + i * height + 19} className={cn("font-sans text-xs", i ? "fill-ink-2" : "fill-ink font-medium")}>{row.title}</text>
              <line x1={left} x2={width - right} y1={top + (i + 1) * height} y2={top + (i + 1) * height} stroke="var(--rule-2)" />
            </g>)}
            {(turns ?? []).flatMap((turn) => [0, rows.findIndex(({ id }) => id === turn.workspace)].filter((row) => row >= 0)
              .filter((row) => row > 0 || turn.kind === "turn").map((row) => {
                const a = x(Date.parse(turn.from)), b = x(turn.to ? Date.parse(turn.to) : now);
                const live = !turn.to;
                return <rect key={`${turn.run}${turn.phase}${turn.kind}${turn.from}${row}`} x={a} y={top + row * height + 8} width={Math.max(4, b - a)} height="14" rx="3"
                  className={cn(turn.kind === "wait" ? "fill-transparent stroke-ink-3 [stroke-dasharray:3_2]" : turn.state === "failed" ? "fill-fail" : "fill-ink-2",
                    live && turn.kind !== "wait" && "fill-you animate-pulse-soft")}>
                  <title>{`${turn.run}: ${turn.kind === "wait" ? `waited to ${turn.phase}` : turn.phase}, ${when(turn.from)}${turn.to ? ` to ${when(turn.to)}` : ", going on"}`}</title>
                </rect>;
              }))}
          </svg>}
      </div>
    </div>
  );
}
