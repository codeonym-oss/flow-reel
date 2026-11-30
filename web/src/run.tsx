// A run's page (GH-137, GH-158): a run as it goes, from its own socket: the phases, what the stage says, its steps, log
// and journal; once it failed or stopped, what went wrong first. Cancel, Resume and Run again. Closing the page closes only
// the socket: the run goes on.
import { useEffect, useRef, useState } from "preact/hooks";
import type { ClientMessage, FailedPage, Fix, Input, LiveRun, RunEntry, RunLog, ServerMessage, StartedRun } from "../../src/studio/api.ts";
import { send, took, when } from "./data.ts";
import { navigate } from "./route.ts";
import { Score } from "./score.tsx";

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

export function Run({ rest, toast }: { rest: string[]; toast: (text: string) => void }) {
  const id = rest.join("/");
  return <Watch key={id} id={id} toast={toast} />;
}

function Watch({ id, toast }: { id: string; toast: (text: string) => void }) {
  const { run, entries, problem, gone, live, pictures, command, input, answer } = useRunSocket(id);
  const [tab, setTab] = useState<"steps" | "log" | "journal">("steps");
  useEffect(() => { if (problem) toast(problem); }, [problem]);
  if (!run) {
    return <section class="screen"><div class="hd"><h1 id="screen-title">{id}</h1></div>
      {gone ? <div class="problem" role="alert">There is no run {id} on this computer, or the studio doesn't answer.</div> : <div class="empty">Opening {id}…</div>}</section>;
  }
  const steps = stepsOf(entries, run);
  // Held before a step, the tab that holds it uses the app; an interrupt lets any tab use it (GH-223, GH-224).
  const usable = run.held?.gate.before === "step" && run.phase === "record" && (run.yours || !!run.held.interrupt);
  return (
    <section class="screen" aria-labelledby="screen-title">
      <div class="hd">
        <h1 id="screen-title">{run.id}</h1>
        <span class="sub"><span class="mono">{run.path}</span> · <span class={`st ${run.waiting ? "waiting" : run.state}`}>{saying(run)}</span></span>
        <span class="sp" />
        <Actions run={run} command={command} toast={toast} holds />
      </div>
      <Meta run={run} />
      {run.held && !isEnded(run) && (run.held.interrupt
        ? <Asked held={run.held} interrupt={run.held.interrupt} answer={answer} />
        : <HeldBar run={run} held={run.held} command={command} />)}
      {gone && <div class="banner" role="status">The studio doesn't answer; it opens the run again when it does.</div>}
      {run.state === "failed" || run.state === "stopped" ? <WentWrong run={run} steps={steps} entries={entries} /> : <div class="stage">
        <div class="under">
          <Stage run={run} steps={steps.length} pictures={live ? pictures : undefined} target={targetOf(entries)}
            use={usable ? input : undefined} />
          <Phases run={run} />
        </div>
        <div class="card panel">
          <section>
            <div class="tabs" role="tablist">
              {([["steps", "Steps", steps.length], ["log", "Log", ""], ["journal", "Journal", entries.length]] as const).map(([key, name, count]) => (
                <button key={key} role="tab" aria-selected={tab === key ? "true" : "false"} onClick={() => setTab(key)}>
                  {name}<span class="cnt">{count}</span>
                </button>))}
            </div>
            <div role="tabpanel">
              {tab === "steps" && <Steps steps={steps} run={run} />}
              {tab === "log" && <Log id={run.id} going={!isEnded(run)} />}
              {tab === "journal" && <pre class="log">{entries.map((entry) => JSON.stringify(entry)).join("\n")}</pre>}
            </div>
          </section>
          <section><div class="note">
            <svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6" /><path d="M8 7v4M8 5v.01" /></svg>
            <span>{usable
              ? "You can use this run's app: click the app and type, as in your own browser. Nothing you type is kept, and it isn't in the reel. Keys this browser keeps, such as Ctrl+W, don't reach it."
              : run.yours ? "You hold this run. Closing this tab lets it wait a few minutes, then stop."
              : "You are watching. Closing this tab or the studio doesn't stop the run."}</span>
          </div></section>
        </div>
      </div>}
      {!run.kind && <Score run={run} entries={entries} snapshots={live ? pictures : undefined} />}
    </section>
  );
}

/** A run that failed or stopped (GH-158): what went wrong first, the step it stopped at, whether it can go on; then its
 * steps, with the log and the journal folded. */
function WentWrong({ run, steps, entries }: { run: LiveRun; steps: Step[]; entries: RunEntry[] }) {
  const during = run.phase ? DOING[run.phase] ?? run.phase : "the run";
  const reason = run.why?.split("\n")[0];
  const at = replays(run.phase) ? steps.at(-1) : undefined;
  const [picture, setPicture] = useState(true);
  const [showed, setShowed] = useState<FailedPage>();
  useEffect(() => {
    if (run.state !== "failed" || !replays(run.phase)) return;
    fetch(`/api/failed?run=${encodeURIComponent(run.id)}`).then(async (r) => { if (r.ok) setShowed(await r.json() as FailedPage); }).catch(() => {});
  }, [run.id, run.state, run.phase]);
  return <>
    <div class={`card wrong ${run.state === "failed" ? "bad" : ""}`} role="alert">
      <div class="said">
        <h2>{run.state === "failed" ? `It failed during ${during}` : `Its process stopped during ${during}`}{reason ? `: ${reason}` : "."}</h2>
        {showed?.step ? <p>At step {showed.step.index + 1}{showed.step.comment ? `, "${showed.step.comment}"` : ""}{showed.step.line ? `, line ${showed.step.line} of ${showed.script}` : ""}.</p>
          : at && <p>At step {at.index + 1}{at.comment ? `, "${at.comment}"` : ""}.</p>}
        <p class={run.resume ? "" : "faint"}>{run.resume ? `It can go on from ${DOING[run.resume] ?? run.resume}: what is done is kept${run.resume === "record" ? "" : ", and it never records again"}.`
          : run.lost ? `It can't go on: ${run.lost}. Run again starts a new run.` : "It can't go on: Run again starts a new run."}</p>
      </div>
      {!showed && at && picture && <img class="shot" src={`/api/step-picture?run=${encodeURIComponent(run.id)}&step=${at.index}`} alt={`The app at step ${at.index + 1}`}
        onError={() => setPicture(false)} />}
    </div>
    {showed && <Showed run={run} page={showed} />}
    {showed && <FixToTry run={run} />}
    {run.why && run.why.includes("\n") && <pre class="err">{run.why}</pre>}
    <Phases run={run} />
    <div class="card panel"><section><h3 class="label">Steps</h3><Steps steps={steps} run={run} /></section></div>
    <details class="fold"><summary>Log</summary><Log id={run.id} going={false} /></details>
    <details class="fold"><summary>Journal <span class="faint small">{entries.length} entries</span></summary>
      <pre class="log">{entries.map((entry) => JSON.stringify(entry)).join("\n")}</pre></details>
  </>;
}

/** What the app showed as the step failed (GH-170): the page, with a box on each element of the role looked for. */
function Showed({ run, page }: { run: LiveRun; page: FailedPage }) {
  const [w, h] = page.viewport;
  return <div class="card panel showed"><section>
    <h3 class="label">What the app showed</h3>
    <div class="page">
      <img src={`/api/failed-picture?run=${encodeURIComponent(run.id)}`} alt="The app as the step failed" />
      {page.elements.length > 0 && <svg viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
        {page.elements.map(({ box }) => <rect x={box.x} y={box.y} width={box.width} height={box.height} />)}</svg>}
    </div>
    <dl>
      {page.target && <><dt>It looked for</dt><dd class="mono">{page.target}</dd></>}
      {page.target && <><dt>On the page</dt><dd>{page.elements.length
        ? page.elements.map(({ name }) => <span class="mono name">{name || "(no name)"}</span>)
        : <span class="faint">nothing of that role</span>}</dd></>}
    </dl>
  </section></div>;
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
  return <div class="card panel fix"><section>
    <h3 class="label">A fix to try</h3>
    {fix ? <>
      <p class="small">"{fix.was}" is gone; {fix.by === "place" ? "where the reel clicked it, the page now has" : "the nearest name on the page is"} "{fix.now}".
        Line {fix.line} of {fix.script}:</p>
      <pre class="diff"><span class="del">- {fix.before.trim()}</span>{fix.after && <span class="ins">+ {fix.after.trim()}</span>}</pre>
      {fix.comment && <p class="small">The step's comment names "{fix.was}" too.</p>}
      <p class="faint small">flow-reel never edits a script: you or your agent do.</p>
    </> : <p class="faint small">No fix to propose: nothing on the page is where the reel acted, or close to that name.</p>}
    <div class="row">
      {fix && <button class="btn primary sm" onClick={copy}>Copy the fix for your agent</button>}
      <a class="btn sm" href={`/reels/${slug}/${run.script}`}>Open the script</a>
      {run.kind === "check" && !run.appBug && <button class="btn sm" onClick={appBug}>It's a bug in the app</button>}
    </div>
    {said && <p class="small" role="status">{said}</p>}
  </section></div>;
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
export function Actions({ run, command, toast, holds = false }: { run: LiveRun; command: (type: Command) => void; toast: (text: string) => void; holds?: boolean }) {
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
    if (run.cancelling) return <span class="faint small">Cancelling…</span>;
    return asking
      ? <span class="confirm"><span class="small">Cancel {run.id}? A cancelled run can't go on.</span>
        <button class="btn danger" onClick={() => { command("cancel"); setAsking(false); }}>Cancel run</button>
        <button class="btn" onClick={() => setAsking(false)}>Keep it going</button></span>
      : <span class="confirm">
        {run.holding ? <><span class="faint small">Holds at its next gate</span>
          {run.yours && <button class="btn" onClick={() => command("release")}>Don't hold</button>}</>
          : holds && !run.held && <button class="btn" title="Stop the run before its next phase" onClick={() => command("hold")}>Hold</button>}
        <button class="btn danger" onClick={() => setAsking(true)}>Cancel run</button></span>;
  }
  return (
    <span class="confirm">
      {run.state === "done" && run.kind !== "check" && <a class="btn primary" href={`/reels/${run.id.replace(/\/\d+$/, "")}/${run.script}`}>{run.kind && run.kind in MADE ? "Share it" : "Open the reel"}</a>}
      {run.resume && <button class="btn primary" disabled={busy} onClick={resume}>{busy ? "Starting…" : `Resume from ${DOING[run.resume] ?? run.resume}`}</button>}
      {(run.state === "failed" || run.state === "cancelled" || run.lost) &&
        <button class={`btn ${run.resume ? "" : "primary"}`} disabled={busy} onClick={again}>Run again</button>}
    </span>
  );
}

/** Where a held run waits, who holds it, since when and for how long more; Step goes to the next gate, Release on
 * (GH-221). */
function HeldBar({ run, held, command }: { run: LiveRun; held: NonNullable<LiveRun["held"]>; command: (type: Command) => void }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(timer); }, []);
  const left = Math.max(0, Date.parse(held.until!) - now);
  const clock = (iso: string) => new Date(iso).toTimeString().slice(0, 5);
  const gate = held.gate.before === "phase" ? `before ${DOING[held.gate.phase] ?? held.gate.phase}` : `before step ${held.gate.step + 1}`;
  return (
    <div class="held-bar" role="status">
      <span class="st held">Held</span>
      <span class="what">{gate}, by {run.yours ? "you" : held.by}, since {clock(held.since)}.
        <span class="faint"> It stops at {clock(held.until!)} if nobody lets it go on ({Math.ceil(left / 60_000)} min).</span></span>
      <span class="sp" />
      <button class="btn" title="Go on to the next gate, and hold there" onClick={() => command("step")}>Step</button>
      <button class="btn primary" onClick={() => command("release")}>Release</button>
    </div>
  );
}

/** What the script asks a person, held by `interrupt` (GH-224): Continue, or the value it asks for. The value goes to
 * the script and is never kept; a secret one is typed unseen. */
function Asked({ held, interrupt, answer }: { held: NonNullable<LiveRun["held"]>; interrupt: { message: string; input?: "text" | "secret" };
  answer: (value?: string) => void }) {
  const [now, setNow] = useState(Date.now());
  const [value, setValue] = useState("");
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(timer); }, []);
  const clock = (iso: string) => new Date(iso).toTimeString().slice(0, 5);
  const left = held.until && Math.max(0, Date.parse(held.until) - now);
  return (
    <form class="held-bar asked" aria-live="assertive" onSubmit={(event) => { event.preventDefault(); answer(interrupt.input ? value : undefined); setValue(""); }}>
      <span class="st held">Needs you</span>
      <span class="what"><b>{interrupt.message}</b>
        <span class="faint"> Step {held.gate.before === "step" ? held.gate.step + 1 : ""}, since {clock(held.since)}.
          {held.until ? ` It waits until ${clock(held.until)} (${Math.ceil((left as number) / 60_000)} min).` : " It waits until someone answers."}</span></span>
      {interrupt.input === "secret" && <input class="answer" type="password" aria-label={interrupt.message} autocomplete="off" value={value}
        onInput={(event) => setValue(event.currentTarget.value)} />}
      {interrupt.input === "text" && <input class="answer" type="text" aria-label={interrupt.message} autocomplete="off" spellcheck={false}
        value={value} onInput={(event) => setValue(event.currentTarget.value)} />}
      <button class="btn primary" type="submit" disabled={!!interrupt.input && !value}>Continue</button>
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
  return (
    <div class="meta">
      <span>{isEnded(run) ? "Took" : "Elapsed"} <b class="mono">{took((end - Date.parse(run.startedAt)) / 1000)}</b></span>
      <span>Started <b class="mono">{when(run.startedAt)}</b></span>
      <span>Voice <b>{run.voice ?? "none"}</b></span>
      <span>flow-reel <b class="mono">{run.flowReel}</b></span>
    </div>
  );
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
function shareOf(event: MouseEvent, img: HTMLImageElement | null): { x: number; y: number } | undefined {
  if (!img?.naturalWidth) return undefined;
  const box = img.getBoundingClientRect();
  const scale = Math.min(box.width / img.naturalWidth, box.height / img.naturalHeight);
  const [w, h] = [img.naturalWidth * scale, img.naturalHeight * scale];
  const clamp = (n: number) => Math.min(1, Math.max(0, n));
  return { x: clamp((event.clientX - box.left - (box.width - w) / 2) / w), y: clamp((event.clientY - box.top - (box.height - h) / 2) / h) };
}

const MOVES_MS = 33;
const NOTCH = 50;

/** The live picture's handlers that send the person's pointer, wheel, keys and paste (GH-223 decision 002). */
function remote(use: (input: Input) => void) {
  let moved = 0;
  let wheel = { x: 0, y: 0 };
  const img = (event: Event) => (event.currentTarget as HTMLElement).querySelector("img");
  const button = (event: MouseEvent) => (event.button === 1 ? 2 : event.button === 2 ? 3 : 1) as 1 | 2 | 3;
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
    onContextMenu: (event: Event) => event.preventDefault(),
    onWheel(event: WheelEvent) {
      event.preventDefault();
      wheel = { x: wheel.x + event.deltaX, y: wheel.y + event.deltaY };
      for (; Math.abs(wheel.y) >= NOTCH; wheel.y -= Math.sign(wheel.y) * NOTCH) use({ type: "wheel", direction: wheel.y > 0 ? "down" : "up" });
      for (; Math.abs(wheel.x) >= NOTCH; wheel.x -= Math.sign(wheel.x) * NOTCH) use({ type: "wheel", direction: wheel.x > 0 ? "right" : "left" });
    },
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

export function Stage({ run, steps, pictures, target, use }: { run: LiveRun; steps: number; pictures?: Pictures; target?: Target; use?: (input: Input) => void }) {
  const [targets, setTargets] = useState(remembered);
  const recording = run.phase === "record" && !run.waiting && (run.state === "running" || run.held?.gate.before === "step");
  if (recording && pictures) {
    const flip = () => { setTargets(!targets); try { localStorage.setItem(TARGETS_KEY, targets ? "off" : "on"); } catch { /* not kept */ } };
    const [x, y, w, h] = target?.box ?? [0, 0, 0, 0];
    return (
      <div class={`frame live${use ? " yours" : ""}`} {...(use ? { ...remote(use), "aria-label": "The app: click and type to use it" } : {})}>
        <LivePicture pictures={pictures} alt={`The app as ${run.id} records it, step ${Math.max(1, steps)}`} />
        {!run.held && targets && target && <div class="target" style={{ left: `${x * 100}%`, top: `${y * 100}%`, width: `${w * 100}%`, height: `${h * 100}%` }}><span>{target.target}</span></div>}
        <div class="frame-bar">
          <span class="chip"><i class="pulse" />{run.held?.gate.before === "step" ? `Held · before step ${run.held.gate.step + 1}${use ? " · yours to use" : ""}` : `Live · step ${Math.max(1, steps)}`}</span>
          <button class={`chip ${targets ? "on" : ""}`} aria-pressed={targets ? "true" : "false"} onClick={flip}>Targets</button>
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
  return (
    <div class={`frame quiet ${run.state === "failed" ? "bad" : ""}`}>
      <div class="veil"><div><h3>{title}</h3><p>{text}</p></div></div>
    </div>
  );
}

export function Phases({ run }: { run: LiveRun }) {
  const phases = phasesOf(run);
  const at = phases.findIndex(([phase]) => phase === (run.waiting?.phase ?? run.phase));
  return (
    <div class="trans" aria-label="Phases">
      <div class="tline">
        {phases.map(([phase], i) => {
          const done = run.state === "done" || run.finished.includes(phase);
          const here = i === at && !done;
          const going = here && (run.state === "running" || run.state === "held") && !run.waiting;
          return <div key={phase} class={`${going ? "now" : ""} ${here && run.state === "failed" ? "bad" : ""}`}><i style={{ width: done ? "100%" : going ? "100%" : "0" }} class={going ? "pulse" : undefined} /></div>;
        })}
      </div>
      <div class="tlab">
        {phases.map(([phase, name], i) => (
          <span key={phase} class={i === at && (run.state === "running" || run.state === "held") ? "now" : undefined}>
            {name}{i === at && run.state === "failed" ? " · failed" : i === at && run.state === "stopped" ? " · stopped" : ""}
          </span>))}
      </div>
    </div>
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
  if (!steps.length) {
    return <p class="faint small">{run.finished.includes("record") ? "The recording kept no steps." : "The steps show as the script is recorded."}</p>;
  }
  return (
    <div class="steps">
      {steps.map((step) => (
        <div key={step.index} class={`stp ${step.state === "now" ? "cur" : step.state === "bad" ? "bad" : ""}`}>
          <span class="n">{step.index + 1}</span>
          <span>{step.comment ?? <span class="faint">no comment</span>}</span>
          <span class="d">{step.state === "now" ? "now" : step.seconds !== undefined ? `${step.seconds.toFixed(1)} s` : ""}</span>
        </div>))}
    </div>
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
  if (!log.text) return <p class="faint small">Nothing printed{going ? " so far" : ""}: the script, the browser and the renderer write here.</p>;
  return <pre class="log" ref={box}>{log.cut ? `… ${Math.round(log.cut / 1024)} KB before this are in the run's log.txt\n` : ""}{log.text}</pre>;
}
