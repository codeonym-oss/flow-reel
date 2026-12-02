// The Reels page (GH-154): the reels that need you first, then the others, then the scripts without a reel yet; each with
// one action, and several recomposed at once.
import { type FormEvent, type ReactNode, useState } from "react";
import { Clapperboard, Copy, FilePlus2, Film, RefreshCw, ShieldCheck, X } from "lucide-react";
import type { OpenedScript, ScriptsView, StartedRun } from "../../src/studio/api.ts";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Notice, PageHeader, Screen, Section, StateBadge } from "@/components/studio";
import { cn } from "@/lib/utils";
import { isGoing, send, usePolled, when } from "./data.ts";
import { useProject } from "./project.ts";
import { navigate } from "./route.ts";
import { reelUrl } from "./reel.tsx";
import { OpenScript, ReelPage } from "./script.tsx";
import { checkedAt, groupReels, type ReelItem } from "./reels.ts";

const key = ({ workspace, script }: ReelItem) => `${workspace.id}/${script.name}`;
const length = (ms: number) => `${Math.floor(ms / 60_000)}:${String(Math.round(ms / 1000) % 60).padStart(2, "0")}`;

export function Reels({ rest, toast }: { rest: string[]; toast: (text: string) => void }) {
  const [slug, ...name] = rest;
  return slug && name.length ? <ReelPage slug={slug} name={name.join("/")} toast={toast} /> : <List toast={toast} />;
}

function List({ toast }: { toast: (text: string) => void }) {
  const project = useProject();
  const view = usePolled<ScriptsView[]>(`/api/reels${project ? `?workspace=${encodeURIComponent(project)}` : ""}`);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [making, setMaking] = useState(false);
  const { needYou, others, noReel } = groupReels(view.data ?? []);
  const all = [...needYou, ...others, ...noReel];
  const many = (view.data?.length ?? 0) > 1;
  const compose = async (items: ReelItem[], kind?: "check") => {
    setBusy(true);
    for (const { workspace, script } of items) {
      try { toast(`${(await send<StartedRun>("/api/runs", { workspace: workspace.id, name: script.name, ...(kind ? { kind } : {}) })).id} started.`); }
      catch (error) { toast(`${script.name}: ${(error as Error).message}`); }
    }
    setPicked(new Set());
    setBusy(false);
    view.refresh();
  };
  const pick = (item: ReelItem) => setPicked((before) => {
    const next = new Set(before);
    if (!next.delete(key(item))) next.add(key(item));
    return next;
  });
  const card = (item: ReelItem) => <ReelCard key={key(item)} item={item} many={many} picked={picked.has(key(item))} pick={() => pick(item)}
    busy={busy} compose={() => compose([item])} />;
  const made = others.length + needYou.filter(({ script }) => script.reel).length;
  return (
    <Screen>
      <PageHeader title="Reels"
        description={view.data ? `${made} made · ${needYou.length} need you · ${noReel.length} without a reel` : " "}
        actions={<>
          <OpenScript toast={toast} />
          {view.data && view.data.length > 0 && <Button variant="outline" onClick={() => setMaking(true)}><FilePlus2 />New script</Button>}
          {all.some(({ script }) => script.reel) &&
            <Button variant="outline" disabled={busy || picked.size > 0} title="Each reel's steps in the app, with no voice or video, one at a time"
              onClick={() => compose(all.filter(({ script }) => script.reel), "check")}><ShieldCheck />Check all now</Button>}
        </>} />
      {view.data && view.data.length > 0 && <NewScript open={making} workspaces={view.data.map(({ workspace }) => workspace)} toast={toast} close={() => setMaking(false)} />}
      {view.error && !view.data && <Notice>{view.error}</Notice>}
      {!view.data && !view.error && <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="aspect-[16/12] rounded-xl" />)}
      </div>}
      {view.data && !all.length && <Empty className="border border-dashed border-border">
        <EmptyHeader>
          <EmptyMedia variant="icon"><Clapperboard /></EmptyMedia>
          <EmptyTitle>No scripts yet</EmptyTitle>
          <EmptyDescription>Add a workspace from the switcher, then ask your agent for a reel.</EmptyDescription>
        </EmptyHeader>
      </Empty>}
      {needYou.length > 0 && <Group title="Need you" count={needYou.length}>{needYou.map(card)}</Group>}
      {others.length > 0 && <Group title={needYou.length ? "The others" : "Reels"} count={others.length}>{others.map(card)}</Group>}
      {noReel.length > 0 && <NoReel items={noReel} many={many} busy={busy} compose={compose} toast={toast}
        root={view.data?.length === 1 ? view.data[0]!.workspace.root : undefined} />}
      {picked.size > 0 && <div role="toolbar" aria-label="The picked reels"
        className="sticky bottom-4 z-10 mx-auto flex items-center gap-3 rounded-xl border border-border bg-popover py-2 pr-2 pl-4 shadow-xl shadow-black/30">
        <span className="text-sm"><b className="font-mono tabular">{picked.size}</b> picked</span>
        <Button variant="ghost" size="sm" onClick={() => setPicked(new Set())}><X />Clear</Button>
        <Button variant="brand" size="sm" disabled={busy} onClick={() => compose(all.filter((item) => picked.has(key(item))))}>
          <RefreshCw />Recompose {picked.size === 1 ? "1 reel" : `${picked.size} reels`}
        </Button>
      </div>}
    </Screen>
  );
}

/** A new script from the starter, in one of the shown workspaces, then opened in the editor (GH-260). */
function NewScript({ open, workspaces, toast, close }: { open: boolean; workspaces: ScriptsView["workspace"][]; toast: (text: string) => void; close: () => void }) {
  const [workspace, setWorkspace] = useState(workspaces[0]!.id);
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const make = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      const made = await send<OpenedScript>("/api/scripts", { workspace, name: name.trim(), url: url.trim() });
      close();
      navigate(`/reels/${made.slug}/${made.name}`);
    } catch (error) { toast((error as Error).message); }
    setBusy(false);
  };
  const chosen = workspaces.find((one) => one.id === workspace);
  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) close(); }}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={make} className="flex flex-col gap-5">
          <DialogHeader>
            <DialogTitle>New script</DialogTitle>
            <DialogDescription>A script from the starter, opened in the editor.</DialogDescription>
          </DialogHeader>
          <FieldGroup>
            {workspaces.length > 1 && <Field>
              <FieldLabel htmlFor="ns-workspace">Workspace</FieldLabel>
              <Select value={workspace} onValueChange={setWorkspace}>
                <SelectTrigger id="ns-workspace" className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>{workspaces.map((one) => <SelectItem key={one.id} value={one.id}>{one.title}</SelectItem>)}</SelectContent>
              </Select>
            </Field>}
            <Field>
              <FieldLabel htmlFor="ns-name">Name</FieldLabel>
              <Input id="ns-name" className="font-mono" placeholder="saved-views" value={name} required autoFocus onChange={(event) => setName(event.target.value)} />
              <FieldDescription className="font-mono text-xs">{chosen ? `${chosen.scripts.replace(/\/?$/, "/")}${name.trim() || "<name>"}.reel.ts` : ""}</FieldDescription>
            </Field>
            <Field>
              <FieldLabel htmlFor="ns-url">The app's address</FieldLabel>
              <Input id="ns-url" className="font-mono" placeholder="http://localhost:3000/" value={url} required onChange={(event) => setUrl(event.target.value)} />
            </Field>
          </FieldGroup>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={close}>Cancel</Button>
            <Button type="submit" variant="brand" disabled={busy || !name.trim() || !url.trim()}>Create and open</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Group({ title, count, children }: { title: string; count: number; children: ReactNode }) {
  return (
    <Section title={title} count={count}>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">{children}</div>
    </Section>
  );
}

/** A reel as a card; without `pick`, it can't be selected (Home, GH-156). */
export function ReelCard({ item: { workspace, script, why }, many, picked = false, pick, busy, compose }: {
  item: ReelItem; many: boolean; picked?: boolean; pick?: () => void; busy: boolean; compose: () => void;
}) {
  const reel = script.reel;
  const last = script.runs[0];
  const page = `/reels/${workspace.slug}/${script.name}`;
  const going = last && isGoing(last) ? last : undefined;
  const checking = script.check && isGoing(script.check) ? script.check : undefined;
  const checked = checkedAt(script);
  const action = going ? <Button size="sm" variant="outline" asChild><a href={`/run/${going.id}`}>Watch the run</a></Button>
    : checking ? <Button size="sm" variant="outline" asChild><a href={`/run/${checking.id}`}>Watch the check</a></Button>
    : typeof why === "object" ? <Button size="sm" variant="brand" asChild><a href={`/run/${"app" in why ? why.check.id : last!.id}`}>See why</a></Button>
    : why === "changed" ? <Button size="sm" variant="brand" disabled={busy} onClick={compose}><RefreshCw />Recompose</Button>
    : <Button size="sm" variant="outline" asChild><a href={page}>Watch</a></Button>;
  const state = going ? <StateBadge tone={going.waiting ? "wait" : "live"}>{going.waiting ? "Waiting its turn" : `Composing · ${going.phase ?? "starting"}`}</StateBadge>
    : checking ? <StateBadge tone="live">Checking against the app</StateBadge>
    : typeof why === "object" && "app" in why ? <StateBadge tone="now" title={why.app}>App changed: {why.app}</StateBadge>
    : typeof why === "object" ? <StateBadge tone="fail" title={why.failed}>Last run failed: {why.failed}</StateBadge>
    : why === "changed" ? <StateBadge tone="now">Script changed since this reel</StateBadge>
    : why === "unchecked" ? <StateBadge tone="muted">Not checked since {checked ? when(checked) : "it was made"}</StateBadge>
    : reel ? <span className="truncate text-xs text-muted-foreground">{why === "current" ? "Current · " : ""}{checked && checked !== reel.at ? `checked ${when(checked)}` : `made ${when(reel.at)}`}</span>
    : null;
  return (
    <Card className={cn("group/reel gap-0 overflow-hidden py-0 transition-colors hover:border-ink-3", picked && "border-now ring-1 ring-now")}>
      <div className="relative aspect-video bg-[#0d0e11]">
        {reel ? <video src={`${reelUrl(workspace.id, script.name, "video.mp4")}#t=0.5`} preload="metadata" muted playsInline aria-hidden="true"
          className="absolute inset-0 size-full object-cover" />
          : <Film className="absolute inset-0 m-auto size-8 text-white/20" aria-hidden />}
        <a href={page} className="absolute inset-0" aria-label={`Open ${script.name}`} />
        {reel && <span className="frame-chip absolute right-2 bottom-2 pointer-events-none">{length(reel.ms)}</span>}
        {pick && <label title="Select to recompose"
          className={cn("absolute top-2 left-2 grid size-7 place-items-center rounded-md bg-black/60 backdrop-blur transition-opacity",
            !picked && "opacity-0 group-hover/reel:opacity-100 focus-within:opacity-100 [@media(hover:none)]:opacity-100")}>
          <Checkbox checked={picked} onCheckedChange={pick} aria-label={`Select ${script.name}`} className="border-white/60" />
        </label>}
      </div>
      <CardContent className="flex flex-col gap-2.5 p-3.5">
        <div className="flex min-w-0 items-baseline gap-2">
          <h3 className="truncate font-medium"><a href={page} className="hover:underline">{script.name}</a></h3>
          {many && <span className="ml-auto shrink-0 truncate text-xs text-muted-foreground">{workspace.title}</span>}
        </div>
        <div className="flex min-h-7 items-center justify-between gap-2">
          <div className="min-w-0">{state}</div>
          <div className="shrink-0">{action}</div>
        </div>
      </CardContent>
    </Card>
  );
}

function NoReel({ items, many, busy, compose, toast, root }: {
  items: ReelItem[]; many: boolean; busy: boolean; compose: (items: ReelItem[]) => void; toast: (text: string) => void; root?: string;
}) {
  const copy = async () => {
    const text = `Make a flow-reel reel of <the feature to show>${root ? ` in ${root}` : ""}: plan the story, write its script, and compose it.`;
    try { await navigator.clipboard.writeText(text); toast("Copied: paste it to your agent and name the feature."); }
    catch { toast(text); }
  };
  return (
    <Section title="No reel yet" count={items.length}
      actions={<Button size="sm" variant="ghost" onClick={copy}><Copy />Copy a request for your agent</Button>}>
      <Card className="gap-0 py-0">
        <ul className="divide-y divide-border">
          {items.map((item) => (
            <li key={key(item)} className="flex items-center gap-3 px-4 py-2.5">
              <span className="flex min-w-0 flex-1 flex-col gap-0.5 sm:flex-row sm:items-baseline sm:gap-3">
                <a href={`/reels/${item.workspace.slug}/${item.script.name}`} className="truncate font-medium hover:underline">{item.script.name}</a>
                <span className="truncate font-mono text-2xs text-muted-foreground">{item.script.path}{many && ` · ${item.workspace.title}`}</span>
              </span>
              <Button size="sm" variant="outline" disabled={busy} onClick={() => compose([item])}>Make the reel</Button>
            </li>
          ))}
        </ul>
      </Card>
    </Section>
  );
}
