// The Checks page: whether each reel's script still works in its app (GH-167), how often each workspace checks, and the
// reels to look at, by what went wrong.
import { useEffect, useState } from "react";
import { CalendarClock, Group as GroupIcon, ShieldCheck } from "lucide-react";
import type { SettingsView, WorkspaceView } from "../../src/studio/api.ts";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Dot, PageHeader, Screen, Section, type Tone, WorkspaceMark } from "@/components/studio";
import { Choice, NothingLeft, type Option, SearchBox, Segments, Toolbar } from "@/components/filters";
import { cn } from "@/lib/utils";
import { groupBy, isGoing, nameOf, took, when } from "./data.ts";
import { causeOf, checkSummary, checkWords } from "./home.ts";
import { ReelPicture } from "./picture.tsx";
import { chooseProject } from "./project.ts";
import { type ReelItem, checkedAt, filterReels } from "./reels.ts";
import { AskCheck, keyOf, pathOf } from "./reels.tsx";
import { navigate, useSearch } from "./route.ts";
import { useStudio } from "./studio-data.tsx";

type Standing = "broken" | "works" | "unchecked" | "going";
const WORDS: Record<Standing, [string, Tone]> = { going: ["Checking", "live"], broken: ["App changed", "now"], unchecked: ["Not checked lately", "muted"], works: ["Works", "run"] };
/** How a reel stands against its app; a changed script or a failed compose says nothing about the app. */
const standingOf = ({ why, script }: ReelItem): Standing =>
  script.check && isGoing(script.check) ? "going" : typeof why === "object" && "app" in why ? "broken"
    : why === "current" || (why !== "unchecked" && Date.now() - Date.parse(checkedAt(script) ?? "") < 7 * 86_400_000) ? "works" : "unchecked";

export function Checks() {
  const { reels, ready, project, starting, start, workspaces, many } = useStudio();
  const [search, set] = useSearch();
  const [asking, setAsking] = useState<ReelItem[]>();
  const text = search.get("q") ?? "", state = search.get("state") ?? "", by = search.get("by") ?? "cause";
  const found = filterReels(reels.filter(({ script }) => script.reel), { text, sort: "checked" });
  const shown = found.filter((item) => !state || standingOf(item) === state);
  const order = Object.keys(WORDS) as Standing[];
  const states: Option[] = [{ key: "", label: "All", count: found.length }, ...order.map((key): Option => ({ key, label: WORDS[key][0], count: found.filter((item) => standingOf(item) === key).length, ...(key === "broken" ? { tone: "now" } : key === "works" ? { tone: "run" } : {}) }))];
  const heading = (item: ReelItem) => by === "workspace" ? item.workspace.title : by === "none" ? "" : standingOf(item) === "broken" ? causeOf((item.why as { app: string }).app) : WORDS[standingOf(item)][0];
  const groups = groupBy([...shown].sort((a, b) => (by === "cause" ? order.indexOf(standingOf(a)) - order.indexOf(standingOf(b)) : 0)), heading);
  return (
    <Screen>
      <PageHeader title="Checks" description="A check runs a reel's script in its app, with no voice or video, to find the reels the app has moved away from."
        actions={shown.length > 0 && <Button disabled={starting} onClick={() => setAsking(shown)}><ShieldCheck />Check {shown.length === found.length && !text ? "all" : shown.length}</Button>} />
      {!ready && <Skeleton className="h-80 rounded-2xl" />}
      {workspaces.some(({ missing }) => !missing) && <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{workspaces.filter(({ missing }) => !missing).map((one) => <Schedule key={one.id} workspace={one} />)}</div>}
      {found.length > 0 || text ? <div className="flex flex-col gap-4">
        <Toolbar>
          <SearchBox value={text} onChange={(q) => set({ q })} placeholder="Find a reel" />
          <span className="sm:ml-auto"><Choice label="Group" icon={GroupIcon} options={{ cause: "What was found", ...(project ? {} : { workspace: "Workspace" }), none: "Nothing" }} value={by} onChange={(key) => set({ by: key === "cause" ? undefined : key })} /></span>
        <div className="flex min-w-0 basis-full"><Segments label="How it stands" options={states} value={state} onChange={(key) => set({ state: key })} /></div>
        </Toolbar>
        {!shown.length && <NothingLeft what="reels" clear={() => set({ q: undefined, state: undefined })} />}
        <div className="flex flex-col gap-8">{groups.map(({ key, items }) => {
          const list = <div className="panel overflow-hidden"><ul className="divide-y divide-border">{items.map((item) => <CheckRow key={keyOf(item)} item={item} check={() => void start([item], "check")} busy={starting} many={many} />)}</ul></div>;
          return key ? <Section key={key} title={key} count={items.length} actions={items.length > 1 && <Button size="sm" variant="ghost" disabled={starting} onClick={() => setAsking(items)}>Check these {items.length}</Button>}>{list}</Section> : <div key="all">{list}</div>;
        })}</div>
      </div> : ready && <p className="py-16 text-center text-muted-foreground">There is no reel to check yet</p>}
      <AskCheck items={asking} close={() => setAsking(undefined)} />
    </Screen>
  );
}

function CheckRow({ item, check, busy, many }: { item: ReelItem; check: () => void; busy: boolean; many: boolean }) {
  const { script, workspace, why } = item, standing = standingOf(item), last = script.check, checked = checkedAt(script);
  const seconds = last?.endedAt && last.state === "done" ? (Date.parse(last.endedAt) - Date.parse(last.startedAt)) / 1000 : undefined;
  return (
    <li className="flex items-center gap-4 px-5 py-3">
      <ReelPicture item={item} still className="h-10 w-18 shrink-0 rounded-md max-sm:hidden" />
      <div className="flex min-w-0 flex-1 flex-col">
        <a href={pathOf(item)} className="truncate font-medium hover:underline" title={script.name}>{nameOf(script.name).title}</a>
        <span className="truncate text-[0.8125rem] text-muted-foreground" title={typeof why === "object" && "app" in why ? why.app : undefined}>{typeof why === "object" && "app" in why ? why.app : many ? workspace.title : script.path}</span>
      </div>
      <span className="flex w-52 shrink-0 flex-col max-md:hidden"><span className="flex items-center gap-2"><Dot tone={WORDS[standing][1]} />{WORDS[standing][0]}</span>
        <span className="truncate pl-4 text-xs text-ink-3 tabular">{checked ? `last worked ${when(checked)}` : ""}{seconds ? `, in ${took(seconds)}` : ""}</span></span>
      <div className="flex shrink-0 gap-1">
        {standing === "broken" && <Button size="sm" variant="ghost" asChild><a href={`/run/${last!.id}`}>See why</a></Button>}
        {standing === "going" ? <Button size="sm" variant="outline" asChild><a href={`/run/${last!.id}`}>Watch</a></Button> : <Button size="sm" variant="outline" disabled={busy} onClick={check}>Check</Button>}
      </div>
    </li>
  );
}

/** When a workspace checks its reels by itself, and what its last scheduled checks found. */
function Schedule({ workspace }: { workspace: WorkspaceView }) {
  const { everyRun } = useStudio();
  const [view, setView] = useState<SettingsView>();
  useEffect(() => { fetch(`/api/settings?workspace=${encodeURIComponent(workspace.id)}`).then(async (response) => { if (response.ok) setView(await response.json() as SettingsView); }).catch(() => {}); }, [workspace.id]);
  const value = (key: string) => String(view?.rows.find((row) => row.key === key)?.value ?? view?.settable[key]?.default ?? "");
  const every = value("checks.every"), summary = checkSummary(workspace, everyRun);
  return (
    <button title="Change when it checks" onClick={() => { chooseProject(workspace.id); navigate("/settings/checks"); }} className="panel flex min-w-0 items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-accent/50">
      <WorkspaceMark title={workspace.title} className="size-8" />
      <span className="flex min-w-0 flex-1 flex-col"><span className="truncate font-medium">{workspace.title}</span>
        <span className="truncate text-xs text-muted-foreground">{!view ? "\u00a0" : every === "never" || !every ? "Only when you check" : `${every === "night" ? "Every night" : "Mondays"} at ${value("checks.at")}, while the studio runs`}</span>
        {summary && <span className="truncate text-xs text-ink-3">{when(summary.at)}: {checkWords(summary)}</span>}</span>
      <CalendarClock className={cn("size-4 shrink-0", every && every !== "never" ? "text-run-ink" : "text-ink-3")} aria-hidden />
    </button>
  );
}
