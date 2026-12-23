// A run's page (GH-137, GH-158): a run as it goes, from its own socket: the phases, what the stage says, its steps, log
// and journal; once it failed or stopped, what went wrong first. Cancel, Resume and Run again. Closing the page closes only
// the socket: the run goes on.
import { type ClipboardEvent, type KeyboardEvent, type PointerEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { AlertTriangle, Check, ChevronDown, Copy, Crosshair, FileCode2, Hand, Info, Maximize, Minimize, Pause, Play, RotateCcw, SkipForward, X } from "lucide-react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Input as TextInput } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Notice, PageHeader, Screen, StateBadge, toneOf } from "@/components/studio";
import { cn } from "@/lib/utils";
import type { ClientMessage, FailedPage, Fix, Input, LiveRun, RunEntry, RunLog, ServerMessage, StartedRun } from "../../src/studio/api.ts";
import { nameOf, send, took, when } from "./data.ts";
import { ReelPicture } from "./picture.tsx";
import type { ReelItem } from "./reels.ts";
import { navigate } from "./route.ts";
import { Score } from "./score.tsx";
import { useStudio } from "./studio-data.tsx";

const COMPOSE = [["record", "Recording"], ["voice", "Voicing"], ["plan", "Planning"], ["render", "Rendering"], ["publish", "Publishing"]] as const;
const CHECK = [["check", "Checking"]] as const;
const GIF = [["gif", "Making the GIF"]] as const;
const REFRAME = [["reframe", "Making the reel's new shape"]] as const;
/** A run's phases and their names: a check and an export have one (GH-168, GH-187, GH-294). */
const phasesOf = (run: Pick<LiveRun, "kind">): readonly (readonly [string, string])[] =>
  run.kind === "check" ? CHECK : run.kind === "gif" ? GIF : run.kind === "vertical" || run.kind === "square" ? REFRAME : COMPOSE;
const DOING: Record<string, string> = Object.fromEntries([...COMPOSE, ...CHECK, ...GIF, ...REFRAME].map(([phase, name]) => [phase, name.toLowerCase()]));
/** What an export run made, beside the reel. */
const MADE = { gif: ["The GIF is ready", "gif"], vertical: ["The vertical reel is ready", "vertical.mp4"], square: ["The square reel is ready", "square.mp4"] } as const;
/** The phases that replay the script, so report its steps. */
const replays = (phase?: string) => phase === "record" || phase === "check";
const AGAIN_MS = 2000;

/** The live picture's newest JPEG, as an object URL, and who shows it: a picture doesn't re-render the screen. */
interface Pictures { latest(): string | undefined; subscribe(show: (url: string) => void): () => void; snapshot(): string | undefined }

type Command = "cancel" | "hold" | "step" | "release";
interface Watched { run?: LiveRun; entries: RunEntry[]; problem?: string; gone?: boolean; live?: boolean; pictures: Pictures; command: (type: Command) => void;
  /** The person's input to a run this tab holds (GH-223). */
  input: (input: Input) => void;
  /** Answers the interrupt that holds the run (GH-224). */
  answer: (value?: string) => void }

/** A run's socket: its entries and state as they come; it opens again when the studio comes back. */
export function useRunSocket(id: string): Watched {
  const [state, setState] = useState<Omit<Watched, "command" | "pictures" | "input" | "answer">>({ entries: [] });
  const socket = useRef<WebSocket | undefined>(undefined);
  const [pictures] = useState(() => {
    let latest: string | undefined;
    let blob: Blob | undefined;
    const shows = new Set<(url: string) => void>();
    return {
      latest: () => latest,
      /** A URL of its own for the newest picture, kept by the score until the page closes (GH-139 decision 003). */
      snapshot: () => blob && URL.createObjectURL(blob),
      subscribe: (show: (url: string) => void) => { shows.add(show); return () => { shows.delete(show); }; },
      put(picture: Blob | undefined) {
        const before = latest;
        const url = picture && URL.createObjectURL(picture);
        blob = picture;
        latest = url;
        if (url) for (const show of shows) show(url);
        if (before) URL.revokeObjectURL(before);
      },
    };
  });
  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const open = () => {
      const ws = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/ws?run=${encodeURIComponent(id)}`);
      socket.current = ws;
      // Every opening sends the whole journal again.
      let entries: RunEntry[] = [];
      ws.onmessage = (event) => {
        // A binary message is a picture of the app while it is recorded (GH-138).
        if (event.data instanceof Blob) {
          pictures.put(event.data);
          setState((before) => before.live ? before : { ...before, live: true });
          return;
        }
        const message = JSON.parse(String(event.data)) as ServerMessage;
        if (message.type === "entries") { entries = [...entries, ...message.entries]; setState((before) => ({ ...before, entries, gone: false })); }
        else if (message.type === "run") setState((before) => ({ ...before, run: message.run, problem: undefined, gone: false }));
        else if (message.type === "problem") setState((before) => ({ ...before, problem: message.error }));
      };
      ws.onclose = () => {
        if (stopped) return;
        setState((before) => ({ ...before, gone: true }));
        timer = setTimeout(open, AGAIN_MS);
      };
    };
    setState({ entries: [] });
    open();
    return () => {
      stopped = true; clearTimeout(timer); socket.current?.close();
      pictures.put(undefined);
    };
  }, [id]);
  const command = (type: Command) => socket.current?.send(JSON.stringify({ v: 1, type } satisfies ClientMessage));
  const input = (input: Input) => socket.current?.send(JSON.stringify({ v: 1, type: "input", input } satisfies ClientMessage));
  const answer = (value?: string) => socket.current?.send(JSON.stringify({ v: 1, type: "answer", ...(value === undefined ? {} : { value }) } satisfies ClientMessage));
  return { ...state, pictures, command, input, answer };
}


export function Run({ rest }: { rest: string[] }) {
  const id = rest.join("/");
  return <Watch key={id} id={id} />;
}

/** The reel a run made, in the place where the run showed itself. */
function Made({ item }: { item: ReelItem }) {
  return (
    <a href={`/reels/${item.workspace.slug}/${item.script.name}`} aria-label="Watch the reel" className="relative block overflow-hidden rounded-2xl shadow-lift-sm">
      <ReelPicture item={item} />
      <span className="absolute inset-0 m-auto grid size-16 place-items-center rounded-full bg-[#ffd400] text-[#0a0a0a]"><Play className="size-7 translate-x-0.5 fill-current" aria-hidden /></span>
    </a>
  );
}

/** A run's state as a badge. */
function RunState({ run }: { run: LiveRun }) {
  const tone = run.waiting ? "wait" : run.cancelling ? "muted" : run.state === "running" ? "live" : toneOf(run.state);
  return <StateBadge tone={tone}>{saying(run).replace(/^./, (c) => c.toUpperCase())}</StateBadge>;
}

function Watch({ id }: { id: string }) {
  const { toast, everyReel } = useStudio();
  const { run, entries, problem, gone, live, pictures, command, input, answer } = useRunSocket(id);
  useEffect(() => { if (problem) toast(problem); }, [problem]);
  if (!run) {
    return <Screen><PageHeader title={id} />
      {gone ? <Notice>There is no run {id} on this computer, or the studio doesn't answer.</Notice>
        : <p className="text-sm text-muted-foreground">Opening {id}…</p>}</Screen>;
  }
  const steps = stepsOf(entries, run);
  // A compose that ended shows the reel it made, while that is still the script's reel.
  const item = run.state === "done" && !run.kind ? everyReel.find(({ workspace, script }) => workspace.id === run.workspace && script.name === run.script) : undefined;
  const made = item?.script.reel && item.script.runs.find(({ kind, state }) => !kind && state === "done")?.id === run.id ? item : undefined;
  // Held before a step, the tab that holds it uses the app; an interrupt lets any tab use it (GH-223, GH-224).
  const usable = run.held?.gate.before === "step" && run.phase === "record" && (run.yours || !!run.held.interrupt);
  return (
    <Screen>
      <PageHeader
        eyebrow={<><a href="/runs" className="hover:text-foreground">Runs</a><span className="text-ink-3" aria-hidden>/</span><a href={`/reels/${run.id.replace(/\/\d+$/, "")}/${run.script}`} className="truncate hover:text-foreground">{run.path}</a></>}
        title={nameOf(run.script).title} note={run.id}
        actions={<Actions run={run} command={command} holds />}>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2"><RunState run={run} /><Meta run={run} /></div>
      </PageHeader>
      {run.held && !isEnded(run) && (run.held.interrupt
        ? <Asked held={run.held} interrupt={run.held.interrupt} answer={answer} />
        : <HeldBar run={run} held={run.held} command={command} />)}
      {gone && <Notice tone="info">The studio doesn't answer; it opens the run again when it does.</Notice>}
      {run.state === "failed" || run.state === "stopped" ? <WentWrong run={run} steps={steps} entries={entries} /> :
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_400px]">
          <div className="flex min-w-0 flex-col gap-5">
            {made ? <Made item={made} /> : <Stage run={run} steps={steps.length} pictures={live ? pictures : undefined} target={targetOf(entries)} use={usable ? input : undefined} />}
            <Phases run={run} entries={entries} />
          </div>
          <Card className="min-h-0 gap-0 py-0 xl:h-0 xl:min-h-full">
            <Tabs defaultValue="steps" className="min-h-0 flex-1 gap-0">
              <div className="border-b border-border px-3 pt-2">
                <TabsList variant="line" className="h-9">
                  <TabsTrigger value="steps">Steps<Count n={steps.length} /></TabsTrigger>
                  <TabsTrigger value="log">Log</TabsTrigger>
                  <TabsTrigger value="journal">Journal<Count n={entries.length} /></TabsTrigger>
                </TabsList>
              </div>
              <TabsContent value="steps" data-steps className="relative min-h-0 overflow-auto p-2"><Steps steps={steps} run={run} /></TabsContent>
              <TabsContent value="log" className="min-h-0 overflow-hidden p-2"><Log id={run.id} going={!isEnded(run)} /></TabsContent>
              <TabsContent value="journal" className="min-h-0 overflow-hidden p-2"><Pre>{entries.map((entry) => JSON.stringify(entry)).join("\n")}</Pre></TabsContent>
            </Tabs>
            <div className="flex items-start gap-2.5 border-t border-border px-4 py-3 text-xs text-muted-foreground">
              {usable ? <Hand className="mt-0.5 size-3.5 shrink-0 text-now" aria-hidden /> : <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />}
              <span>{usable
                ? "You can use this run's app: click the app and type, as in your own browser. Nothing you type is kept, and it isn't in the reel. Keys this browser keeps, such as Ctrl+W, don't reach it."
                : run.yours ? "You hold this run. Closing this tab lets it wait a few minutes, then stop."
                : "You are watching. Closing this tab or the studio doesn't stop the run."}</span>
            </div>
          </Card>
        </div>}
      {!run.kind && <Score run={run} entries={entries} snapshots={live ? pictures : undefined} />}
    </Screen>
  );
}

const Count = ({ n }: { n: number }) => <span className="ml-1 text-xs font-normal text-ink-3 tabular">{n}</span>;

/** A log or a journal: monospace, scrolled on its own. */
function Pre({ children, box }: { children: ReactNode; box?: React.Ref<HTMLPreElement> }) {
  return <pre ref={box} className="max-h-[480px] overflow-auto rounded-lg bg-muted/50 p-3 font-mono text-[11.5px] leading-relaxed whitespace-pre-wrap text-ink-2 [overflow-wrap:anywhere]">{children}</pre>;
}

/** A fold of the run's page: a title that opens what is under it. */
function Fold({ title, meta, children }: { title: string; meta?: string; children: ReactNode }) {
  return (
    <Collapsible className="group/fold panel">
      <CollapsibleTrigger className="title flex w-full items-center gap-2 px-5 py-3.5 text-left text-base">
        {title}{meta && <span className="text-[0.8125rem] font-normal tracking-normal text-ink-3">{meta}</span>}
        <ChevronDown className="ml-auto size-4 text-ink-3 transition-transform group-data-[state=open]/fold:rotate-180" aria-hidden />
      </CollapsibleTrigger>
      <CollapsibleContent className="border-t border-border p-3">{children}</CollapsibleContent>
    </Collapsible>
  );
}

/** A run that failed or stopped (GH-158): what went wrong first, the step it stopped at, whether it can go on; then its
 * steps, with the log and the journal folded. */
function WentWrong({ run, steps, entries }: { run: LiveRun; steps: Step[]; entries: RunEntry[] }) {
  const during = run.phase ? DOING[run.phase] ?? run.phase : "the run";
  const [reason, ...more] = run.why?.split("\n") ?? [], rest = more.join("\n").trim();
  const at = replays(run.phase) ? steps.at(-1) : undefined;
  const [picture, setPicture] = useState(true);
  const [showed, setShowed] = useState<FailedPage>();
  useEffect(() => {
    if (run.state !== "failed" || !replays(run.phase)) return;
    fetch(`/api/failed?run=${encodeURIComponent(run.id)}`).then(async (r) => { if (r.ok) setShowed(await r.json() as FailedPage); }).catch(() => {});
  }, [run.id, run.state, run.phase]);
  const failed = run.state === "failed";
  return <>
    <Card role="alert" className="gap-0 overflow-hidden py-0">
      <div className="grid gap-4 p-5 md:grid-cols-[minmax(0,1fr)_auto]">
        <div className="flex min-w-0 gap-3">
          <span className={cn("grid size-8 shrink-0 place-items-center rounded-lg", failed ? "bg-fail-soft text-fail" : "bg-now-soft text-now")}>
            {failed ? <AlertTriangle className="size-4" /> : <Pause className="size-4" />}
          </span>
          <div className="flex min-w-0 flex-col gap-1.5">
            <h2 className="title text-lg leading-6 [overflow-wrap:anywhere]">{failed && reason ? reason.replace(/^step \d+ \(".*"\) failed: /, "") : `Its process stopped during ${during}`}</h2>
            {showed?.step ? <p className="text-sm">At step {showed.step.index + 1}{showed.step.comment ? `, "${showed.step.comment}"` : ""}{showed.step.line ? `, line ${showed.step.line} of ${showed.script}` : ""}.</p>
              : at && <p className="text-sm">At step {at.index + 1}{at.comment ? `, "${at.comment}"` : ""}.</p>}
            <p className={cn("text-sm", !run.resume && "text-muted-foreground")}>{run.resume && run.kind ? `Resume does the ${run.kind === "check" ? "check" : "export"} again, as the same run.` : run.resume ? `It can go on from ${DOING[run.resume] ?? run.resume}: what is done is kept${run.resume === "record" ? "" : ", and it never records again"}.`
              : run.lost ? `It can't go on: ${run.lost}. Run again starts a new run.` : "It can't go on: Run again starts a new run."}</p>
          </div>
        </div>
        {!showed && at && picture && <img className="w-full max-w-sm rounded-lg border border-border bg-[#0d0e11]" src={`/api/step-picture?run=${encodeURIComponent(run.id)}&step=${at.index}`}
          alt={`The app at step ${at.index + 1}`} onError={() => setPicture(false)} />}
      </div>
      {rest && <pre className="max-h-64 overflow-auto border-t border-border bg-fail-soft/40 p-4 font-mono text-xs leading-relaxed whitespace-pre-wrap text-fail [overflow-wrap:anywhere]">{rest}</pre>}
    </Card>
    {showed && <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_400px]"><Showed run={run} page={showed} /><FixToTry run={run} /></div>}
    {phasesOf(run).length > 1 && <Phases run={run} entries={entries} />}
    <Card className="gap-0 py-0">
      <h3 className="title border-b border-border px-5 py-3.5 text-base">Steps <Count n={steps.length} /></h3>
      <div className="p-2"><Steps steps={steps} run={run} /></div>
    </Card>
    <Fold title="Log"><Log id={run.id} going={false} /></Fold>
    <Fold title="Journal" meta={`${entries.length} entries`}><Pre>{entries.map((entry) => JSON.stringify(entry)).join("\n")}</Pre></Fold>
  </>;
}

/** What the app showed as the step failed (GH-170): the page, with a box on each element of the role looked for. */
function Showed({ run, page }: { run: LiveRun; page: FailedPage }) {
  const [w, h] = page.viewport;
  const [picture, setPicture] = useState(true);
  return (
    <Card className="gap-3 p-4">
      <h3 className="title text-base">What the app showed</h3>
      {picture && <div className="relative overflow-hidden rounded-lg bg-[#0d0e11]">
        <img className="block w-full" onError={() => setPicture(false)} src={`/api/failed-picture?run=${encodeURIComponent(run.id)}`} alt="The app as the step failed" />
        {page.elements.length > 0 && <svg className="absolute inset-0 size-full" viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
          {page.elements.map(({ box }, i) => <rect key={i} x={box.x} y={box.y} width={box.width} height={box.height} fill="rgb(255 212 0 / .12)" stroke="#ffd400" strokeWidth="2" strokeDasharray="6 4" />)}</svg>}
      </div>}
      {page.target && <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-sm">
        <dt className="text-muted-foreground">It looked for</dt><dd className="font-mono text-xs">{page.target}</dd>
        <dt className="text-muted-foreground">On the page</dt>
        <dd className="flex flex-wrap gap-1.5">{page.elements.length
          ? page.elements.map(({ name }, i) => <Badge key={i} variant="muted" className="font-mono">{name || "(no name)"}</Badge>)
          : <span className="text-muted-foreground">nothing of that role</span>}</dd>
      </dl>}
    </Card>
  );
}

/** A fix to try (GH-171): proposed, never applied. */
function FixToTry({ run }: { run: LiveRun }) {
  const [fix, setFix] = useState<Fix | null>();
  const [said, setSaid] = useState<string>();
  useEffect(() => {
    fetch(`/api/fix?run=${encodeURIComponent(run.id)}`).then(async (r) => setFix(r.ok ? await r.json() as Fix : null)).catch(() => setFix(null));
  }, [run.id]);
  if (fix === undefined) return null;
  const slug = run.id.split("/")[0];
  const copy = async () => {
    const text = `In ${fix!.script}, line ${fix!.line}: the step looks for "${fix!.was}", which the app now calls "${fix!.now}". Change\n` +
      `  ${fix!.before.trim()}\nto\n  ${fix!.after?.trim() ?? `the same, naming "${fix!.now}"`}\n` +
      `${fix!.comment ? `The step's comment names "${fix!.was}" too: say "${fix!.now}" there.\n` : ""}` +
      `Then check it again: flow-reel check ${fix!.script}`;
    try { await navigator.clipboard.writeText(text); setSaid("Copied: paste it to your agent."); } catch { setSaid(text); }
  };
  const appBug = async () => {
    try { await send("/api/runs/app-bug", { run: run.id }); setSaid("Noted: a bug in the app. The reel stays as it is."); }
    catch (error) { setSaid((error as Error).message); }
  };
  return (
    <Card className="gap-3 p-4">
      <h3 className="title text-base">A fix to try</h3>
      {fix ? <>
        <p className="text-sm">"{fix.was}" is gone; {fix.by === "place" ? "where the reel clicked it, the page now has" : "the nearest name on the page is"} "{fix.now}".
          Line {fix.line} of <span className="font-mono text-xs">{fix.script}</span>:</p>
        <pre className="overflow-x-auto rounded-lg bg-muted/50 font-mono text-xs leading-6">
          <span className="block bg-fail-soft px-3 text-fail">- {fix.before.trim()}</span>
          {fix.after && <span className="block bg-run-soft px-3 text-run-ink">+ {fix.after.trim()}</span>}
        </pre>
        {fix.comment && <p className="text-sm">The step's comment names "{fix.was}" too.</p>}
        <p className="text-xs text-muted-foreground">flow-reel never edits a script: you or your agent do.</p>
      </> : <p className="text-sm text-muted-foreground">No fix to propose: nothing on the page is where the reel acted, or close to that name.</p>}
      <div className="flex flex-wrap gap-2">
        {fix && <Button size="sm" onClick={copy}><Copy />Copy the fix for your agent</Button>}
        <Button size="sm" variant="outline" asChild><a href={`/reels/${slug}/${run.script}`}><FileCode2 />Open the script</a></Button>
        {run.kind === "check" && !run.appBug && <Button size="sm" variant="ghost" onClick={appBug}>It's a bug in the app</Button>}
      </div>
      {said && <p className="text-xs text-muted-foreground [overflow-wrap:anywhere]" role="status">{said}</p>}
    </Card>
  );
}

const isEnded = (run: LiveRun) => run.state === "done" || run.state === "failed" || run.state === "stopped" || run.state === "cancelled";

/** What a run is doing, in a few words. */
function saying(run: LiveRun): string {
  if (run.waiting) return `waiting${run.waiting.behind ? ` for ${run.waiting.behind}` : ""} to start ${DOING[run.waiting.phase] ?? run.waiting.phase}`;
  if (run.cancelling) return "cancelling";
  if (run.state === "running" || run.state === "held") return run.phase ? DOING[run.phase] ?? run.phase : run.state;
  if (run.state === "failed" || run.state === "stopped") return `${run.state}${run.phase ? ` during ${DOING[run.phase]}` : ""}`;
  return run.state;
}

/** `holds`: only the run's own page holds a run, since its tab keeps the control connection (GH-221 decision 001). */
export function Actions({ run, command, holds = false }: { run: LiveRun; command: (type: Command) => void; holds?: boolean }) {
  const { toast } = useStudio();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => setAsking(false), [run.state]);
  const act = async (what: () => Promise<void>) => {
    setBusy(true);
    try { await what(); } catch (error) { toast((error as Error).message); }
    setBusy(false);
  };
  const again = () => act(async () => {
    const started = await send<StartedRun>("/api/runs", { workspace: run.workspace, name: run.script });
    toast(`${started.id} started.`);
    navigate(`/run/${started.id}`);
  });
  const resume = () => act(async () => { await send<StartedRun>("/api/runs/resume", { run: run.id }); toast(`${run.id} goes on.`); });
  if (!isEnded(run)) {
    if (run.cancelling) return <span className="text-sm text-muted-foreground">Cancelling…</span>;
    return (
      <div className="flex flex-wrap items-center gap-2">
        {run.holding ? <>
          <span className="text-xs text-muted-foreground">Holds at its next gate</span>
          {run.yours && <Button size="sm" variant="outline" onClick={() => command("release")}>Don't hold</Button>}
        </> : holds && !run.held && <Button size="sm" variant="outline" title="Stop the run before its next phase" onClick={() => command("hold")}><Pause />Hold</Button>}
        <Button size="sm" variant="destructive" onClick={() => setAsking(true)}><X />Cancel run</Button>
        <AlertDialog open={asking} onOpenChange={setAsking}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Cancel {run.id}?</AlertDialogTitle>
              <AlertDialogDescription>A cancelled run can't go on. Run again starts a new run of the script.</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Keep it going</AlertDialogCancel>
              <AlertDialogAction variant="destructive" onClick={() => command("cancel")}>Cancel run</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      {run.state === "done" && run.kind !== "check" && <Button size="sm" asChild>
        <a href={`/reels/${run.id.replace(/\/\d+$/, "")}/${run.script}`}>{run.kind && run.kind in MADE ? "Share it" : "Open the reel"}</a></Button>}
      {run.resume && <Button size="sm" disabled={busy} onClick={resume}><Play />{busy ? "Starting…" : `Resume from ${DOING[run.resume] ?? run.resume}`}</Button>}
      {(run.state === "failed" || run.state === "cancelled" || run.lost) &&
        <Button size="sm" variant={run.resume ? "outline" : "default"} disabled={busy} onClick={again}><RotateCcw />Run again</Button>}
    </div>
  );
}

const clock = (iso: string) => new Date(iso).toTimeString().slice(0, 5);

/** A bar that says the run waits for a person. */
function Waits({ label, children, action, live }: { label: string; children: ReactNode; action: ReactNode; live?: "assertive" }) {
  return (
    <div role="status" aria-live={live} className="flex flex-wrap items-center gap-x-4 gap-y-2.5 rounded-2xl bg-now-soft px-4 py-3">
      <Badge className="bg-you font-semibold text-on-you">{label}</Badge>
      <div className="min-w-0 flex-1 text-sm">{children}</div>
      <div className="flex flex-wrap items-center gap-2">{action}</div>
    </div>
  );
}

/** Where a held run waits, who holds it, since when and for how long more; Step goes to the next gate, Release on
 * (GH-221). */
function HeldBar({ run, held, command }: { run: LiveRun; held: NonNullable<LiveRun["held"]>; command: (type: Command) => void }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(timer); }, []);
  const left = Math.max(0, Date.parse(held.until!) - now);
  const gate = held.gate.before === "phase" ? `before ${DOING[held.gate.phase] ?? held.gate.phase}` : `before step ${held.gate.step + 1}`;
  return (
    <Waits label="Held" action={<>
      <Button size="sm" variant="outline" title="Go on to the next gate, and hold there" onClick={() => command("step")}><SkipForward />Step</Button>
      <Button size="sm" variant="now" onClick={() => command("release")}><Play />Release</Button>
    </>}>
      <span className="font-medium">{gate[0]!.toUpperCase()}{gate.slice(1)}, by {run.yours ? "you" : held.by}, since {clock(held.since)}.</span>
      <span className="text-muted-foreground"> It stops at {clock(held.until!)} if nobody lets it go on ({Math.ceil(left / 60_000)} min).</span>
    </Waits>
  );
}

/** What the script asks a person, held by `interrupt` (GH-224): Continue, or the value it asks for. The value goes to
 * the script and is never kept; a secret one is typed unseen. */
function Asked({ held, interrupt, answer }: { held: NonNullable<LiveRun["held"]>; interrupt: { message: string; input?: "text" | "secret" };
  answer: (value?: string) => void }) {
  const [now, setNow] = useState(Date.now());
  const [value, setValue] = useState("");
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(timer); }, []);
  const left = held.until && Math.max(0, Date.parse(held.until) - now);
  return (
    <form onSubmit={(event) => { event.preventDefault(); answer(interrupt.input ? value : undefined); setValue(""); }}>
      <Waits label="Needs you" live="assertive" action={<>
        {interrupt.input && <TextInput className="h-8 w-56 bg-background" type={interrupt.input === "secret" ? "password" : "text"} aria-label={interrupt.message}
          autoComplete="off" spellCheck={false} value={value} onChange={(event) => setValue(event.target.value)} />}
        <Button size="sm" variant="now" type="submit" disabled={!!interrupt.input && !value}><Check />Continue</Button>
      </>}>
        <b className="font-semibold">{interrupt.message}</b>
        <span className="text-muted-foreground"> Step {held.gate.before === "step" ? held.gate.step + 1 : ""}, since {clock(held.since)}.
          {held.until ? ` It waits until ${clock(held.until)} (${Math.ceil((left as number) / 60_000)} min).` : " It waits until someone answers."}</span>
      </Waits>
    </form>
  );
}

function Meta({ run }: { run: LiveRun }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (isEnded(run)) return;
    const every = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(every);
  }, [isEnded(run)]);
  const end = run.endedAt ? Date.parse(run.endedAt) : now;
  const fact = (name: string, value: ReactNode, mono = true) =>
    <span className="flex items-baseline gap-1.5 text-xs text-muted-foreground">{name}<b className={cn("font-medium text-foreground", mono && "tabular")}>{value}</b></span>;
  return <>
    {fact(isEnded(run) ? "Took" : "Elapsed", took((end - Date.parse(run.startedAt)) / 1000))}
    {fact("Started", when(run.startedAt))}
    {fact("Voice", run.voice ?? "none", false)}
    {fact("flow-reel", run.flowReel)}
  </>;
}

interface Target { target: string; box: [number, number, number, number] }

/** The latest target the recording clicked or typed into, while it records (GH-138 decision 004). */
export function targetOf(entries: RunEntry[]): Target | undefined {
  for (let i = entries.length - 1; i >= 0; i--) {
    const entry = entries[i]!;
    if (entry.phase === "record" && entry.type !== "progress") return undefined;
    const what = entry.what as { type?: string } & Partial<Target> | undefined;
    if (entry.type === "progress" && what?.type === "target" && what.target && what.box) return { target: what.target, box: what.box };
  }
  return undefined;
}

const TARGETS_KEY = "flow-reel.targets";
const remembered = () => { try { return localStorage.getItem(TARGETS_KEY) !== "off"; } catch { return true; } };

/** The app while it is recorded, with its target; otherwise what the run is doing (decision 005). */
function LivePicture({ pictures, alt }: { pictures: Pictures; alt: string }) {
  const img = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const show = (url: string) => { if (img.current) img.current.src = url; };
    const latest = pictures.latest();
    if (latest) show(latest);
    return pictures.subscribe(show);
  }, [pictures]);
  return <img ref={img} alt={alt} />;
}

/** Where an event is on the picture, as shares of its width and height; the picture is letterboxed in its frame. */
function shareOf(event: { clientX: number; clientY: number }, img: HTMLImageElement | null): { x: number; y: number } | undefined {
  if (!img?.naturalWidth) return undefined;
  const box = img.getBoundingClientRect();
  const scale = Math.min(box.width / img.naturalWidth, box.height / img.naturalHeight);
  const [w, h] = [img.naturalWidth * scale, img.naturalHeight * scale];
  const clamp = (n: number) => Math.min(1, Math.max(0, n));
  return { x: clamp((event.clientX - box.left - (box.width - w) / 2) / w), y: clamp((event.clientY - box.top - (box.height - h) / 2) / h) };
}

const MOVES_MS = 33;
const NOTCH = 50;

/** The live picture's handlers that send the person's pointer, keys and paste (GH-223 decision 002). The wheel is
 * `wheelOf`: React listens to it passively, so it couldn't keep the studio's page from scrolling. */
function remote(use: (input: Input) => void) {
  let moved = 0;
  const img = (event: { currentTarget: EventTarget }) => (event.currentTarget as HTMLElement).querySelector("img");
  const button = (event: PointerEvent) => (event.button === 1 ? 2 : event.button === 2 ? 3 : 1) as 1 | 2 | 3;
  return {
    tabIndex: 0,
    onPointerMove(event: PointerEvent) {
      if (event.timeStamp - moved < MOVES_MS) return;
      moved = event.timeStamp;
      const at = shareOf(event, img(event));
      if (at) use({ type: "move", ...at });
    },
    onPointerDown(event: PointerEvent) {
      (event.currentTarget as HTMLElement).focus();
      const at = shareOf(event, img(event));
      if (at) use({ type: "down", ...at, button: button(event) });
      event.preventDefault();
    },
    onPointerUp(event: PointerEvent) {
      const at = shareOf(event, img(event));
      if (at) use({ type: "up", ...at, button: button(event) });
    },
    onContextMenu: (event: { preventDefault(): void }) => event.preventDefault(),
    onKeyDown(event: KeyboardEvent) {
      // Ctrl+V or Cmd+V comes as the paste, with its text.
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "v") return;
      event.preventDefault();
      use({ type: "key", key: event.key, ...(event.ctrlKey ? { ctrl: true } : {}), ...(event.altKey ? { alt: true } : {}),
        ...(event.shiftKey ? { shift: true } : {}), ...(event.metaKey ? { meta: true } : {}) });
    },
    onPaste(event: ClipboardEvent) {
      event.preventDefault();
      const text = event.clipboardData?.getData("text/plain");
      if (text) use({ type: "paste", text });
    },
  };
}

/** The wheel on the live picture, in notches, kept from scrolling the studio. */
function wheelOf(use: (input: Input) => void) {
  let wheel = { x: 0, y: 0 };
  return (event: WheelEvent) => {
    event.preventDefault();
    wheel = { x: wheel.x + event.deltaX, y: wheel.y + event.deltaY };
    for (; Math.abs(wheel.y) >= NOTCH; wheel.y -= Math.sign(wheel.y) * NOTCH) use({ type: "wheel", direction: wheel.y > 0 ? "down" : "up" });
    for (; Math.abs(wheel.x) >= NOTCH; wheel.x -= Math.sign(wheel.x) * NOTCH) use({ type: "wheel", direction: wheel.x > 0 ? "right" : "left" });
  };
}

const keep = (event: { stopPropagation(): void }) => event.stopPropagation();

export function Stage({ run, steps, pictures, target, use }: { run: LiveRun; steps: number; pictures?: Pictures; target?: Target; use?: (input: Input) => void }) {
  const [targets, setTargets] = useState(remembered);
  const frame = useRef<HTMLDivElement>(null);
  const [full, setFull] = useState(false);
  useEffect(() => {
    const changed = () => setFull(document.fullscreenElement !== null && document.fullscreenElement === frame.current);
    document.addEventListener("fullscreenchange", changed);
    return () => document.removeEventListener("fullscreenchange", changed);
  }, []);
  const recording = run.phase === "record" && !run.waiting && (run.state === "running" || run.held?.gate.before === "step");
  const live = recording && !!pictures;
  useEffect(() => {
    const box = frame.current;
    if (!live || !use || !box) return;
    const wheel = wheelOf(use);
    box.addEventListener("wheel", wheel, { passive: false });
    return () => box.removeEventListener("wheel", wheel);
  }, [live, use]);
  if (live) {
    const flip = () => { setTargets(!targets); try { localStorage.setItem(TARGETS_KEY, targets ? "off" : "on"); } catch { /* not kept */ } };
    const [x, y, w, h] = target?.box ?? [0, 0, 0, 0];
    return (
      <div ref={frame} className={cn("frame outline-none", use && "yours")} {...(use ? { ...remote(use), "aria-label": "The app: click and type to use it" } : {})}>
        <LivePicture pictures={pictures!} alt={`The app as ${run.id} records it, step ${Math.max(1, steps)}`} />
        {!run.held && targets && target && <div className="frame-target" style={{ left: `${x * 100}%`, top: `${y * 100}%`, width: `${w * 100}%`, height: `${h * 100}%` }}><span>{target.target}</span></div>}
        {/* The bar's buttons are the studio's: what is done on them doesn't reach the app. */}
        <div className="absolute inset-x-3 top-3 z-5 flex items-center gap-2" onPointerDown={keep} onPointerUp={keep} onKeyDown={keep}>
          <span className="frame-chip">
            <span className={cn("size-1.5 rounded-full", run.held ? "bg-[#ffd400]" : "bg-[#ff4d4d] animate-pulse-soft")} />
            {run.held?.gate.before === "step" ? `Held · before step ${run.held.gate.step + 1}${use ? " · yours to use" : ""}` : `Live · step ${Math.max(1, steps)}`}
          </span>
          <span className="flex-1" />
          <button className="frame-chip" aria-pressed={targets} onClick={flip}><Crosshair className="size-3" />Targets</button>
          <button className="frame-chip" onClick={() => full ? document.exitFullscreen() : frame.current?.requestFullscreen()}>
            {full ? <Minimize className="size-3" /> : <Maximize className="size-3" />}{full ? "Exit full screen" : "Full screen"}</button>
        </div>
      </div>
    );
  }
  let title: string, text: string;
  if (run.waiting) {
    title = run.waiting.behind ? `Waiting for ${run.waiting.behind}` : "Waiting for its turn";
    text = `One run at a time records, voices on this computer or renders. This run starts ${DOING[run.waiting.phase] ?? run.waiting.phase} as soon as it is its turn.`;
  } else if (run.state === "queued") {
    title = "Starting"; text = "The run's process is starting.";
  } else if (run.held?.interrupt) {
    title = "Needs you";
    text = run.phase === "record" ? `${run.held.interrupt.message} Use the app here; none of it is in the reel. Continue lets it go on.`
      : `${run.held.interrupt.message} Continue lets it go on.`;
  } else if (run.held) {
    title = "Held";
    text = `It waits ${run.held.gate.before === "phase" ? `before ${DOING[run.held.gate.phase] ?? run.held.gate.phase}` : `before step ${run.held.gate.step + 1}`}. Step or Release lets it go on.`;
  } else if (run.state === "running" || run.state === "held") {
    title = run.cancelling ? "Cancelling" : `${phasesOf(run).find(([phase]) => phase === run.phase)?.[1] ?? "Working"}`;
    text = run.phase === "check" ? `Step ${Math.max(1, steps)} of the script, in the app, with no voice or video.`
      : run.phase === "record" ? `Step ${Math.max(1, steps)} of the script. The app shows here as soon as its first picture arrives.`
      : `${run.finished.length} of ${phasesOf(run).length} phases done.`;
  } else if (run.state === "failed") {
    title = `It failed during ${DOING[run.phase ?? ""] ?? "the run"}`; text = run.why ?? "";
  } else if (run.state === "stopped") {
    const kept = run.finished.map((phase) => DOING[phase]).join(", ");
    title = "The run's process stopped";
    text = run.resume ? `${kept ? `${kept[0]!.toUpperCase()}${kept.slice(1)}: done and kept. ` : ""}Resume goes on from ${DOING[run.resume]}${run.resume === "record" ? "" : "; it never records again"}.`
      : run.lost ? `It can't go on: ${run.lost}. Run again starts a new run.` : run.why ?? "";
  } else if (run.state === "done") {
    const made = run.kind && run.kind !== "check" ? MADE[run.kind] : undefined;
    title = run.kind === "check" ? "Every step worked in the app" : made ? made[0] : "The reel is ready";
    text = made ? `${run.script}.${made[1]}, beside the reel: its Share tab downloads it.` : run.reel ?? "";
  } else {
    title = "Cancelled"; text = "Run again starts a new run of the script.";
  }
  const going = (run.state === "running" || run.state === "queued") && !run.held;
  return (
    <div className={cn("frame grid place-items-center", run.state === "failed" && "shadow-[0_0_0_1px_var(--fail)]")}>
      <div aria-hidden className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgb(255_255_255/.05),transparent_70%)]" />
      <div className="relative flex max-w-[min(560px,85%)] flex-col items-center gap-2.5 text-center text-[#f5f5f0]">
        {going && <span className="mb-1 flex gap-1" aria-hidden>{[0, 1, 2].map((i) => <i key={i} className="size-1.5 animate-pulse-soft rounded-full bg-[#ffd400]" style={{ animationDelay: `${i * 200}ms` }} />)}</span>}
        <h3 className={cn("text-[clamp(16px,2.6cqw,24px)] font-semibold tracking-tight", run.state === "failed" && "text-[#ff6b5c]")}>{title}</h3>
        <p className="line-clamp-4 text-[clamp(12px,1.6cqw,14px)] leading-relaxed text-[#a3a39e] [overflow-wrap:anywhere]">{text}</p>
      </div>
    </div>
  );
}

/** How long each phase took so far, from the journal; a phase that ran again after a resume counts both times. */
export function phaseSeconds(entries: readonly RunEntry[], now = Date.now()): Map<string, number> {
  const spent = new Map<string, number>();
  let open: { phase: string; at: number } | undefined;
  const close = (at: number) => { if (open) spent.set(open.phase, (spent.get(open.phase) ?? 0) + Math.max(0, at - open.at) / 1000); open = undefined; };
  for (const entry of entries) {
    if (entry.type === "phase-started" && entry.phase) { close(Date.parse(entry.at)); open = { phase: entry.phase, at: Date.parse(entry.at) }; }
    else if (["phase-finished", "failed", "stopped", "cancelled", "done"].includes(entry.type)) close(Date.parse(entry.at));
  }
  close(now);
  return spent;
}

export function Phases({ run, entries, upright = false }: { run: LiveRun; entries?: readonly RunEntry[]; upright?: boolean }) {
  const phases = phasesOf(run), spent = phaseSeconds(entries ?? [], run.endedAt ? Date.parse(run.endedAt) : undefined);
  const at = phases.findIndex(([phase]) => phase === (run.waiting?.phase ?? run.phase));
  return (
    <ol aria-label="Phases" className={cn("gap-2", upright ? "flex flex-col gap-4" : "panel grid p-4")} style={upright ? undefined : { gridTemplateColumns: `repeat(${phases.length}, minmax(0, 1fr))` }}>
      {phases.map(([phase, name], i) => {
        const done = run.state === "done" || run.finished.includes(phase);
        const here = i === at && !done;
        const going = here && (run.state === "running" || run.state === "held") && !run.waiting;
        const bad = here && run.state === "failed", seconds = spent.get(phase);
        return (
          <li key={phase} aria-current={going ? "step" : undefined} className="flex min-w-0 flex-col gap-2">
            <span className={cn("h-1.5 overflow-hidden rounded-full", done ? "bg-run" : bad ? "bg-fail" : here && run.state === "stopped" ? "bg-you" : "bg-mark-2")}>
              {going && <span className="block h-full w-full animate-pulse-soft bg-you" />}
            </span>
            <span className={cn("flex flex-wrap items-center gap-x-2 text-[0.8125rem]", done || going ? "text-foreground" : bad ? "text-fail" : "text-ink-3", going && "font-medium")}>
              {name}{bad ? ", failed" : here && run.state === "stopped" ? ", stopped" : ""}
              {seconds !== undefined && <span className="text-xs font-normal text-ink-3 tabular">{took(seconds)}</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

interface Step { index: number; comment?: string; seconds?: number; state: "done" | "now" | "bad" }

/** The recording's steps from its progress entries, and how long each took (decision 004). */
export function stepsOf(entries: RunEntry[], run: LiveRun): Step[] {
  const steps: { index: number; comment?: string; at: number }[] = [];
  let ended: number | undefined;
  for (const entry of entries) {
    const what = entry.what as { type?: string; index?: number; comment?: string } | undefined;
    if (entry.type === "phase-started" && replays(entry.phase)) { steps.length = 0; ended = undefined; }
    if (entry.type === "progress" && replays(entry.phase) && what?.type === "step" && typeof what.index === "number") {
      steps.push({ index: what.index, ...(what.comment ? { comment: what.comment } : {}), at: Date.parse(entry.at) });
    }
    if ((entry.type === "phase-finished" && replays(entry.phase)) || ((entry.type === "failed" || entry.type === "stopped" || entry.type === "cancelled") && ended === undefined && steps.length)) {
      ended ??= Date.parse(entry.at);
    }
  }
  const failedHere = run.state === "failed" && replays(run.phase);
  return steps.map((step, i) => {
    const until = steps[i + 1]?.at ?? ended;
    const last = i === steps.length - 1;
    return { index: step.index, ...(step.comment ? { comment: step.comment } : {}), ...(until !== undefined ? { seconds: (until - step.at) / 1000 } : {}),
      state: last && failedHere ? "bad" : last && until === undefined ? "now" : "done" };
  });
}

function Steps({ steps, run }: { steps: Step[]; run: LiveRun }) {
  const now = useRef<HTMLLIElement>(null);
  // The current step stays in view inside its own list, without scrolling the page.
  useEffect(() => {
    const line = now.current, box = line?.closest<HTMLElement>("[data-steps]");
    if (line && box && (line.offsetTop < box.scrollTop || line.offsetTop + line.offsetHeight > box.scrollTop + box.clientHeight)) box.scrollTop = line.offsetTop - box.clientHeight + line.offsetHeight + 8;
  }, [steps.length]);
  if (!steps.length) {
    return <p className="px-2 py-6 text-center text-sm text-muted-foreground">{run.finished.includes("record") ? "The recording kept no steps." : "The steps show as the script is recorded."}</p>;
  }
  return (
    <ol className="flex flex-col">
      {steps.map((step) => (
        <li key={step.index} ref={step.state === "now" ? now : undefined}
          className={cn("grid grid-cols-[28px_minmax(0,1fr)_auto] items-baseline gap-2 rounded-md px-2 py-1.5 text-sm",
            step.state === "now" && "bg-accent", step.state === "bad" && "bg-fail-soft")}>
          <span className={cn("text-xs tabular", step.state === "now" ? "font-semibold text-now" : step.state === "bad" ? "text-fail" : "text-ink-3")}>{step.index + 1}</span>
          <span className={cn("[overflow-wrap:anywhere]", !step.comment && "text-ink-3")}>{step.comment ?? "Nothing said"}</span>
          <span className={cn("text-xs tabular", step.state === "now" ? "text-now" : "text-muted-foreground")}>
            {step.state === "now" ? "now" : step.seconds !== undefined ? `${step.seconds.toFixed(1)} s` : ""}</span>
        </li>))}
    </ol>
  );
}

/** The run's log, asked again every 2 seconds while the run goes (decision 003). */
function Log({ id, going }: { id: string; going: boolean }) {
  const [log, setLog] = useState<RunLog>();
  const box = useRef<HTMLPreElement>(null);
  useEffect(() => {
    let stopped = false;
    const ask = async () => {
      try {
        const response = await fetch(`/api/log?run=${encodeURIComponent(id)}`);
        if (response.ok && !stopped) setLog(await response.json() as RunLog);
      } catch { /* the banner says the studio is gone */ }
    };
    ask();
    if (!going) return () => { stopped = true; };
    const every = setInterval(ask, 2000);
    return () => { stopped = true; clearInterval(every); };
  }, [id, going]);
  useEffect(() => {
    const pre = box.current;
    if (pre && pre.scrollHeight - pre.scrollTop - pre.clientHeight < 40) pre.scrollTop = pre.scrollHeight;
  }, [log?.text]);
  if (!log) return null;
  if (!log.text) return <p className="px-2 py-6 text-center text-sm text-muted-foreground">Nothing printed{going ? " so far" : ""}: the script, the browser and the renderer write here.</p>;
  return <Pre box={box}>{log.cut ? `… ${Math.round(log.cut / 1024)} KB before this are in the run's log.txt\n` : ""}{log.text}</Pre>;
}
