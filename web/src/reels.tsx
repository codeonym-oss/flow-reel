// The Reels page (GH-154): every reel and script, found by name, filtered by state, grouped and sorted, as pictures or as a
// list; each with the one action it needs, and several picked at once.
import { useState } from "react";
import { ArrowDownWideNarrow, Copy, FilePlus2, Group as GroupIcon, LayoutGrid, List as ListIcon, RefreshCw, ShieldCheck, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import { Ask, Notice, PageHeader, Screen, Section, Dot } from "@/components/studio";
import { Choice, NothingLeft, type Option, SearchBox, Segments, Toolbar } from "@/components/filters";
import { cn } from "@/lib/utils";
import { isGoing, length, nameOf, plural, when } from "./data.ts";
import { askForScript } from "./new-script.tsx";
import { ReelPicture } from "./picture.tsx";
import { navigate, useSearch } from "./route.ts";
import { ReelPage } from "./script.tsx";
import { GROUPS, type GroupKey, NEED, type ReelItem, SORTS, STATES, type SortKey, type StateKey, checkedAt, filterReels, groupItems, stateKey } from "./reels.ts";
import { useStudio } from "./studio-data.tsx";

export const keyOf = ({ workspace, script }: ReelItem) => `${workspace.id}/${script.name}`;
export const pathOf = ({ workspace, script }: ReelItem) => `/reels/${workspace.slug}/${script.name}`;
const TONES: Partial<Record<StateKey, Option["tone"]>> = { failed: "fail", app: "now", changed: "now", current: "run" };

export function Reels({ rest }: { rest: string[] }) {
  const [slug, ...name] = rest;
  return slug && name.length ? <ReelPage slug={slug} name={name.join("/")} /> : <List />;
}

function List() {
  const { reels, ready, error, project, start, starting, everyWorkspace } = useStudio();
  const [search, set] = useSearch();
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [asking, setAsking] = useState<ReelItem[]>();
  const text = search.get("q") ?? "", state = search.get("state") ?? "";
  const sort = (search.get("sort") ?? "newest") as SortKey, by = (search.get("by") ?? "state") as GroupKey, table = search.get("view") === "list";
  const found = filterReels(reels, { text, sort });
  const shown = filterReels(reels, { text, state, sort });
  const count = (key: StateKey) => found.filter((item) => stateKey(item) === key).length;
  const states: Option[] = [{ key: "", label: "All", count: found.length }, ...(Object.keys(STATES) as StateKey[]).map((key) => ({ key, label: STATES[key], count: count(key), tone: TONES[key] }))];
  if (state === "need") states.splice(1, 0, { key: "need", label: "Need you", count: found.filter((item) => NEED.includes(stateKey(item))).length });
  const groups = groupItems(shown, by);
  const chosen = reels.filter((item) => picked.has(keyOf(item)));
  const pick = (item: ReelItem) => setPicked((before) => { const next = new Set(before); if (!next.delete(keyOf(item))) next.add(keyOf(item)); return next; });
  const made = shown.filter(({ script }) => script.reel);
  const compose = async () => { await start(chosen); setPicked(new Set()); };
  return (
    <Screen className="gap-4">
      <PageHeader title="Reels" note={ready ? reels.filter(({ script }) => script.reel).length : undefined} actions={<>
        {made.length > 0 && <Button variant="outline" disabled={starting} onClick={() => setAsking(made)}><ShieldCheck />Check {made.length === reels.filter(({ script }) => script.reel).length ? "all" : made.length}</Button>}
      </>} />
      {reels.length > 0 && <Toolbar>
        <SearchBox value={text} onChange={(q) => set({ q })} placeholder="Find a reel" />
        <div className="flex flex-wrap items-center gap-1 sm:ml-auto">
          <Choice label="Group" icon={GroupIcon} options={project ? Object.entries(GROUPS).filter(([key]) => key !== "workspace") as [string, string][] : GROUPS} value={by} onChange={(key) => set({ by: key === "state" ? undefined : key })} />
          <Choice label="Sort" icon={ArrowDownWideNarrow} options={SORTS} value={sort} onChange={(key) => set({ sort: key === "newest" ? undefined : key })} />
          <div role="group" aria-label="Show as" className="flex rounded-lg bg-raised/70 p-0.5">
            {([["", LayoutGrid, "Pictures"], ["list", ListIcon, "List"]] as const).map(([key, Icon, name]) => (
              <button key={name} aria-label={name} title={name} aria-pressed={table === (key === "list")} onClick={() => set({ view: key })}
                className="grid size-8 place-items-center rounded-lg text-ink-3 hover:text-foreground aria-pressed:bg-card aria-pressed:text-foreground aria-pressed:shadow-lift-sm"><Icon className="size-4" /></button>))}
          </div>
        </div>
        <div className="flex min-w-0 basis-full"><Segments label="State" options={states} value={state} onChange={(key) => set({ state: key })} /></div>
      </Toolbar>}
      {error && !ready && <Notice>{error}</Notice>}
      {!ready && !error && <div className="grid gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">{Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="aspect-[16/12] rounded-2xl" />)}</div>}
      {ready && !reels.length && <NoScripts any={everyWorkspace.length > 0} />}
      {ready && reels.length > 0 && !shown.length && <NothingLeft what="reels" clear={() => set({ q: undefined, state: undefined })} />}
      <div className="flex flex-col gap-10">
        {groups.map(({ key, title, items }) => {
          const body = table ? <ReelTable items={items} picked={picked} pick={pick} /> : by === "state" && key === "none" ? <NoReel items={items} />
            : <div className="grid gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">{items.map((item) => <ReelCard key={keyOf(item)} item={item} picked={picked.has(keyOf(item))} pick={() => pick(item)} />)}</div>;
          return title ? <Section key={key} title={title} count={items.length}>{body}</Section> : <div key={key}>{body}</div>;
        })}
      </div>
      {picked.size > 0 && <div role="toolbar" aria-label="The picked reels" className="sticky bottom-5 z-20 mx-auto flex items-center gap-1.5 rounded-2xl bg-popover py-1.5 pr-1.5 pl-4 shadow-lift">
        <span className="mr-2 tabular">{picked.size} picked</span>
        <Button variant="ghost" size="sm" onClick={() => setPicked(new Set(shown.map(keyOf)))}>Pick all {shown.length}</Button>
        <Button variant="ghost" size="sm" onClick={() => setPicked(new Set())}><X />Clear</Button>
        <Button variant="outline" size="sm" disabled={starting || !chosen.some(({ script }) => script.reel)} onClick={() => setAsking(chosen.filter(({ script }) => script.reel))}><ShieldCheck />Check</Button>
        <Button size="sm" disabled={starting} onClick={compose}><RefreshCw />{chosen.every(({ script }) => script.reel) ? "Recompose" : "Compose"}</Button>
      </div>}
      <AskCheck items={asking} close={() => setAsking(undefined)} done={() => setPicked(new Set())} />
    </Screen>
  );
}

/** Checking clicks and types in the app for real, so checking many asks first. */
export function AskCheck({ items, close, done }: { items?: ReelItem[]; close: () => void; done?: () => void }) {
  const { start, starting } = useStudio();
  const n = items?.length ?? 0;
  return (
    <Ask open={n > 0} close={close} title={`Check ${plural(n, "reel")} against ${n === 1 ? "its app" : "their apps"}?`} yes={starting ? "Starting…" : `Check ${plural(n, "reel")}`} busy={starting}
      act={async () => { await start(items!, "check"); done?.(); close(); }}>
      {n === 1 ? "Its script's steps run" : "Each script's steps run, one reel at a time"} in the app for real, with no voice or video. Make sure the app is running.
    </Ask>
  );
}

function NoScripts({ any }: { any: boolean }) {
  return (
    <div className="flex max-w-xl flex-col items-start gap-5 py-20">
      <h2 className="title text-4xl leading-none text-balance">{any ? "Your first reel starts with a script" : "Add your app's folder to begin"}</h2>
      <p className="text-base leading-relaxed text-muted-foreground">{any ? "A script clicks through your app and says what is happening. Write one from the starter, or ask your agent for a reel of a feature."
        : "A workspace is a project flow-reel knows. Add one, then write a script or ask your agent for a reel."}</p>
      {any ? <Button onClick={() => askForScript()}><FilePlus2 />New script</Button> : <Button asChild><a href="/workspaces">Add a workspace</a></Button>}
    </div>
  );
}

/** What a reel is doing or how it stands, and the page that says why. */
export function useStanding(item: ReelItem) {
  const { script, why } = item, reel = script.reel, last = script.runs[0];
  const going = last && isGoing(last) ? last : undefined, checking = script.check && isGoing(script.check) ? script.check : undefined;
  const checked = checkedAt(script);
  if (going) return { tone: going.waiting ? "wait" as const : going.state === "held" ? "now" as const : "live" as const, text: going.waiting ? "Waiting its turn" : going.state === "held" ? "Waits for you" : `Composing, ${going.phase ?? "starting"}`, run: going, going: true };
  if (checking) return { tone: checking.waiting ? "wait" as const : "live" as const, text: checking.waiting ? "Check waiting its turn" : "Checking", run: checking, going: true };
  if (typeof why === "object") return "app" in why ? { tone: "now" as const, text: "App changed", detail: why.app, run: why.check } : { tone: "fail" as const, text: "Last run failed", detail: why.failed, run: last };
  if (why === "changed") return { tone: "now" as const, text: "Script changed" };
  if (!reel) return { tone: "muted" as const, text: "No reel yet" };
  return { tone: why === "current" ? "run" as const : "muted" as const, text: why === "current" ? "Current" : checked && checked !== reel.at ? `Checked ${when(checked)}` : "Not checked since it was made" };
}

/** The one action a reel needs, if any: watch what goes on, see what is wrong, or make it again. */
function Needed({ item, quiet }: { item: ReelItem; quiet?: boolean }) {
  const { start, starting } = useStudio();
  const standing = useStanding(item);
  if (standing.run) return <Button size="sm" variant="outline" asChild><a href={`/run/${standing.run.id}`}>{standing.going ? "Watch" : "See why"}</a></Button>;
  if (item.why === "changed" || !item.script.reel) return <Button size="sm" variant="outline" disabled={starting} onClick={() => void start([item])}>{item.script.reel ? "Recompose" : "Compose"}</Button>;
  return quiet ? null : <Button size="sm" variant="ghost" asChild><a href={pathOf(item)}>Watch</a></Button>;
}

/** A reel as its picture; without `pick`, it can't be selected (Home, GH-156). */
export function ReelCard({ item, picked = false, pick }: { item: ReelItem; picked?: boolean; pick?: () => void }) {
  const { many } = useStudio();
  const { workspace, script } = item, page = pathOf(item), { title, folder } = nameOf(script.name);
  const standing = useStanding(item);
  return (
    <article className="group/reel relative flex min-w-0 flex-col gap-3">
      <div className="relative">
        <a href={page} aria-label={`Open ${script.name}`} tabIndex={-1} className="block"><ReelPicture item={item} className={cn("rounded-2xl shadow-lift-sm transition-shadow group-hover/reel:shadow-lift", picked && "shadow-[0_0_0_2px_var(--ink)]!")} /></a>
        {pick && <label title="Pick" className={cn("absolute top-2.5 left-2.5 grid size-7 place-items-center rounded-lg bg-black/65 transition-opacity", !picked && "opacity-0 group-hover/reel:opacity-100 focus-within:opacity-100 [@media(hover:none)]:opacity-100")}>
          <Checkbox checked={picked} onCheckedChange={pick} aria-label={`Pick ${script.name}`} className="border-white/70" />
        </label>}
      </div>
      <div className="flex items-start gap-3 px-0.5">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <h3 className="truncate font-medium" title={script.name}><a href={page} className="hover:underline">{title}</a></h3>
          <p className="flex min-w-0 items-center gap-2 text-[0.8125rem] text-muted-foreground" title={standing.detail}><Dot tone={standing.tone} /><span className="truncate">{standing.text}</span></p>
          <p className="truncate text-xs text-ink-3">{[many && workspace.title, folder, script.reel && when(script.reel.at)].filter(Boolean).join(" · ")}</p>
        </div>
        <Needed item={item} quiet />
      </div>
    </article>
  );
}

const COLUMNS = "grid-cols-[20px_minmax(0,1fr)_auto] md:grid-cols-[28px_72px_minmax(0,1.6fr)_minmax(0,1fr)_104px] lg:grid-cols-[28px_72px_minmax(0,1.6fr)_minmax(0,1fr)_60px_60px_112px_104px]";

function ReelTable({ items, picked, pick }: { items: ReelItem[]; picked: Set<string>; pick: (item: ReelItem) => void }) {
  return (
    <div className="panel overflow-hidden">
      <div aria-hidden className={cn("grid items-center gap-x-4 border-b border-border px-4 py-2 text-xs text-ink-3", COLUMNS)}>
        <span /><span className="max-md:hidden" /><span>Reel</span><span className="max-md:hidden">State</span><span className="text-right max-lg:hidden">Steps</span><span className="text-right max-lg:hidden">Length</span><span className="max-lg:hidden">Made</span><span />
      </div>
      <ul className="divide-y divide-border">{items.map((item) => <ReelRow key={keyOf(item)} item={item} picked={picked.has(keyOf(item))} pick={() => pick(item)} />)}</ul>
    </div>
  );
}

function ReelRow({ item, picked, pick }: { item: ReelItem; picked: boolean; pick: () => void }) {
  const { many } = useStudio();
  const { script, workspace } = item, { title, folder } = nameOf(script.name), standing = useStanding(item);
  return (
    <li className={cn("grid cursor-pointer items-center gap-x-4 px-4 py-2 transition-colors hover:bg-accent/50", COLUMNS, picked && "bg-accent/60")}
      onClick={(event) => { if (!(event.target as Element).closest("a, button, [role=checkbox]")) navigate(pathOf(item)); }}>
      <Checkbox checked={picked} onCheckedChange={pick} aria-label={`Pick ${script.name}`} />
      <ReelPicture item={item} still className="rounded-md max-md:hidden" />
      <span className="flex min-w-0 flex-col"><a href={pathOf(item)} title={script.name} className="truncate font-medium hover:underline">{title}</a>
        <span className="truncate text-xs text-ink-3 max-md:hidden">{[many && workspace.title, folder].filter(Boolean).join(" · ") || script.path}</span>
        <span className="flex items-center gap-2 truncate text-xs text-muted-foreground md:hidden"><Dot tone={standing.tone} />{standing.text}</span></span>
      <span className="flex min-w-0 flex-col max-md:hidden"><span className="flex items-center gap-2"><Dot tone={standing.tone} /><span className="truncate">{standing.text}</span></span>
        {standing.detail && <span className="truncate pl-4 text-xs text-ink-3" title={standing.detail}>{standing.detail}</span>}</span>
      <span className="text-right tabular max-lg:hidden">{script.reel?.steps}</span>
      <span className="text-right tabular max-lg:hidden">{script.reel && length(script.reel.ms)}</span>
      <span className="text-muted-foreground tabular max-lg:hidden">{script.reel && when(script.reel.at)}</span>
      <span className="flex justify-end"><Needed item={item} /></span>
    </li>
  );
}

function NoReel({ items }: { items: ReelItem[] }) {
  const { many, start, starting, views, toast } = useStudio();
  const root = views.length === 1 ? views[0]!.workspace.root : undefined;
  const copy = async () => {
    const text = `Make a flow-reel reel of <the feature to show>${root ? ` in ${root}` : ""}: plan the story, write its script, and compose it.`;
    try { await navigator.clipboard.writeText(text); toast("Copied: paste it to your agent and name the feature."); } catch { toast(text); }
  };
  return (
    <div className="panel overflow-hidden">
      <ul className="divide-y divide-border">
        {items.map((item) => (
          <li key={keyOf(item)} className="flex items-center gap-4 px-5 py-3">
            <span className="flex min-w-0 flex-1 flex-col"><a href={pathOf(item)} className="truncate font-medium hover:underline">{nameOf(item.script.name).title}</a>
              <span className="truncate text-xs text-ink-3">{many && `${item.workspace.title} · `}{item.script.path}</span></span>
            <Button size="sm" variant="outline" disabled={starting} onClick={() => void start([item])}>Compose</Button>
          </li>))}
      </ul>
      <button onClick={copy} className="flex w-full items-center gap-2 border-t border-border px-5 py-3 text-left text-[0.8125rem] text-muted-foreground hover:bg-accent/50 hover:text-foreground"><Copy className="size-4 text-ink-3" />Copy a request for your agent</button>
    </div>
  );
}
