// The Activity page: how many runs, how they ended, what they lasting, and where the time went, over a period; and one day's
// turns at heavy work, hour by hour.
import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { TurnView } from "../../src/studio/api.ts";
import { Button } from "@/components/ui/button";
import { PageHeader, Screen, Section, Stat } from "@/components/studio";
import { Segments } from "@/components/filters";
import { BarRow, DayScore, RunsPerDay } from "./charts.tsx";
import { dayOf, isGoing, nameOf, plural, lasting, usePolled } from "./data.ts";
import { useSearch } from "./route.ts";
import { busiest, making, median, perDay, sinceOf, timeSpent } from "./runs.ts";
import { useStudio } from "./studio-data.tsx";

const PHASE: Record<string, string> = { record: "Recording", voice: "Voicing", render: "Rendering", check: "Checking", gif: "Making GIFs", reframe: "Reframing" };
const TOP = 6;
const midnightOf = (iso: string | number) => { const day = new Date(iso); day.setHours(0, 0, 0, 0); return day.getTime(); };

export function Activity() {
  const { runs, workspaces, reels, titles, many, project } = useStudio();
  const [search, set] = useSearch();
  const days = Number(search.get("days") ?? 30), since = sinceOf(days);
  const asked = useMemo(() => new Date(since).toISOString(), [since]);
  const turns = (usePolled<TurnView[]>(`/api/today?since=${encodeURIComponent(asked)}`).data ?? []).filter(({ workspace }) => !project || workspace === project);
  const mine = runs.filter((run) => Date.parse(run.startedAt) >= since), ended = mine.filter((run) => !isGoing(run)), judged = ended.filter(({ state }) => state === "done" || state === "failed");
  const made = ended.filter((run) => making(run) === "reel" && run.state === "done"), done = judged.filter(({ state }) => state === "done").length;
  const middle = median(made.map((run) => (Date.parse(run.endedAt!) - Date.parse(run.startedAt)) / 1000));
  const spent = timeSpent(turns).sort((a, b) => b.seconds * b.turns - a.seconds * a.turns), most = busiest(mine), longest = Math.max(1, ...spent.map(({ seconds, turns }) => seconds * turns));
  return (
    <Screen>
      <PageHeader title="Activity" actions={<Segments label="Period" value={String(days)} onChange={(key) => set({ days: key === "30" ? undefined : key })} options={[["7", "7 days"], ["14", "14 days"], ["30", "30 days"], ["90", "90 days"]].map(([key, label]) => ({ key: key!, label: label! }))} />} />
      <div className="panel overflow-hidden">
        <div className="grid grid-cols-2 border-b border-border lg:grid-cols-4 [&>*+*]:border-l [&>*+*]:border-border max-lg:[&>*:nth-child(3)]:border-l-0 max-lg:[&>*:nth-child(n+3)]:border-t">
          <Stat label="Reels composed" value={made.length} line={`of ${plural(new Set(made.map(({ workspace, script }) => `${workspace}/${script}`)).size, "script")}`} />
          <Stat label="Runs that worked" value={judged.length ? `${Math.round(done / judged.length * 100)}%` : "–"} line={judged.length ? `${done} of ${judged.length}, checks and exports too` : "nothing ended"} />
          <Stat label="From script to reel" value={middle === undefined ? "–" : lasting(middle)} line="half of the runs took less" />
          <Stat label="Heavy work" value={lasting(spent.reduce((sum, { seconds, turns }) => sum + seconds * turns, 0))} line="recording, voicing and rendering" />
        </div>
        <div className="p-5"><RunsPerDay days={perDay(mine, days)} height={260} /></div>
      </div>
      <Day turns={turns} rows={workspaces} />
      <div className="grid items-start gap-6 xl:grid-cols-2">
        <Section title="Where the time goes"><div className="panel overflow-hidden">{spent.length ? <ul className="divide-y divide-border">{spent.map((one) => <BarRow key={one.phase} title={PHASE[one.phase] ?? one.phase} share={one.seconds * one.turns / longest}
          line={`${plural(one.turns, "turn")}, ${lasting(one.seconds)} each${one.waited ? `, after ${lasting(one.waited)} of waiting` : ""}`} value={lasting(one.seconds * one.turns)} />)}</ul> : <p className="px-5 py-12 text-center text-muted-foreground">No heavy work in this period</p>}</div></Section>
        <Section title="Scripts that ran most"><div className="panel overflow-hidden">{most.length ? <ul className="divide-y divide-border">{most.slice(0, TOP).map((one) => {
          const item = reels.find(({ workspace, script }) => workspace.id === one.workspace && script.name === one.script);
          return <BarRow key={`${one.workspace}/${one.script}`} title={nameOf(one.script).title} line={[many && titles.get(one.workspace), one.failed && `${one.failed} failed`].filter(Boolean).join(", ")} value={plural(one.runs, "run")}
            share={one.runs / most[0]!.runs} part={one.failed / one.runs} href={item && `/reels/${item.workspace.slug}/${one.script}?tab=runs`} />;
        })}</ul> : <p className="px-5 py-12 text-center text-muted-foreground">Nothing ran in this period</p>}</div></Section>
      </div>
    </Screen>
  );
}

/** One day of heavy work: the last that had some, and the days before and after it. */
function Day({ turns, rows }: { turns: TurnView[]; rows: { id: string; title: string }[] }) {
  const days = [...new Set(turns.map(({ from }) => midnightOf(from)))].sort((a, b) => a - b);
  const [picked, setPicked] = useState<number>();
  const at = picked !== undefined && days.includes(picked) ? days.indexOf(picked) : days.length - 1, day = days[at];
  if (day === undefined) return null;
  const shown = turns.filter(({ from }) => midnightOf(from) === day);
  return (
    <Section title={dayOf(new Date(day).toISOString())} description="Heavy work, hour by hour" actions={<>
      <Button size="icon-sm" variant="ghost" aria-label="The day before with work" disabled={at === 0} onClick={() => setPicked(days[at - 1])}><ChevronLeft /></Button>
      <Button size="icon-sm" variant="ghost" aria-label="The day after with work" disabled={at === days.length - 1} onClick={() => setPicked(days[at + 1])}><ChevronRight /></Button></>}>
      <div className="panel p-5"><DayScore day={day} turns={shown} rows={rows.filter(({ id }) => shown.some(({ workspace }) => workspace === id))} /></div>
    </Section>
  );
}
