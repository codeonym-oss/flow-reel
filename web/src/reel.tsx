// The reel played (GH-155): the video, its timeline under one playhead (the sound, the steps and the notes), and beside it
// what is said or the notes on it. The score of what happens when is below (GH-140 decisions 001 to 004).
import { type FormEvent, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent, type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { Captions, ChevronDown, Copy, FastForward, Maximize, MessageSquarePlus, Minimize, Pause, Play, Repeat, Rewind } from "lucide-react";
import type { NoteView, NotesView, ReelView } from "../../src/studio/api.ts";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { Toggle } from "@/components/ui/toggle";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Keys, Notice } from "@/components/studio";
import { Choice, Segments } from "@/components/filters";
import { cn } from "@/lib/utils";
import { length, plural, send } from "./data.ts";
import { NoteRow } from "./notes.tsx";
import { reelUrl } from "./picture.tsx";
import { useSearch } from "./route.ts";
import { ScoreView, clock, withPictures } from "./score.tsx";
import { useStudio } from "./studio-data.tsx";

const SPEEDS = [0.5, 1, 1.5, 2];
const SKIP_MS = 5000;

export function Replay({ workspace, name }: { workspace: string; name: string }) {
  const { toast, refresh } = useStudio();
  const [search, set] = useSearch();
  const side = search.get("side") === "notes" ? "notes" : "said";
  const url = (path: string) => reelUrl(workspace, name, path);
  const [notes, setNotes] = useState<NotesView>();
  const [text, setText] = useState("");
  const [adding, setAdding] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);
  const [reel, setReel] = useState<ReelView | undefined>();
  const [problem, setProblem] = useState<string | undefined>();
  const video = useRef<HTMLVideoElement>(null);
  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [captions, setCaptions] = useState(true);
  const [loop, setLoop] = useState<number | undefined>();
  const lines = useRef<HTMLOListElement>(null);
  // The player and its controls fill the screen together, so they stay usable there.
  const stage = useRef<HTMLDivElement>(null);
  const [full, setFull] = useState(false);
  useEffect(() => {
    const changed = () => setFull(document.fullscreenElement !== null && document.fullscreenElement === stage.current);
    document.addEventListener("fullscreenchange", changed);
    return () => document.removeEventListener("fullscreenchange", changed);
  }, []);
  const toggleFull = () => { if (full) void document.exitFullscreen(); else void stage.current?.requestFullscreen(); };

  useEffect(() => {
    fetch(`/api/reel?workspace=${encodeURIComponent(workspace)}&name=${encodeURIComponent(name)}`).then(async (response) => {
      if (response.ok) setReel(await response.json() as ReelView);
      else setProblem(((await response.json().catch(() => ({}))) as { error?: string }).error ?? `the studio answered ${response.status}`);
    }, () => setProblem("the studio doesn't answer"));
  }, [workspace, name]);

  const loadNotes = () => fetch(`/api/notes?workspace=${encodeURIComponent(workspace)}&name=${encodeURIComponent(name)}`)
    .then(async (response) => { if (response.ok) setNotes(await response.json() as NotesView); }).catch(() => {});
  useEffect(() => { void loadNotes(); }, [workspace, name]);

  // The playhead follows the video, a few times a frame at most.
  useEffect(() => {
    let frame = 0;
    let shown = -1;
    const tick = () => {
      const element = video.current;
      if (element) {
        const ms = element.currentTime * 1000;
        if (Math.abs(ms - shown) >= 40) { shown = ms; setT(ms); }
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);

  const steps = reel ? (reel.run ? withPictures(reel.run, reel.steps) : reel.steps.map(({ picture: _, ...step }) => step)) : [];
  const duration = reel?.durationMs ?? 0;
  const at = steps.findLast((step) => step.startMs <= t + 1);
  const looped = steps.find((step) => step.index === loop);

  // Loop a step: back to its start at its end.
  useEffect(() => {
    if (looped && video.current && t >= looped.endMs) video.current.currentTime = looped.startMs / 1000;
  }, [t, looped]);
  useEffect(() => { if (video.current) video.current.playbackRate = speed; }, [speed]);
  useEffect(() => {
    const track = video.current?.textTracks[0];
    if (track) track.mode = captions ? "showing" : "hidden";
  }, [captions, reel]);
  // The current line stays in view in the transcript, without scrolling the page.
  useEffect(() => {
    const box = lines.current;
    const line = box?.querySelector<HTMLElement>("[aria-current=true]");
    if (box && line && (line.offsetTop < box.scrollTop || line.offsetTop + line.offsetHeight > box.scrollTop + box.clientHeight)) {
      box.scrollTop = line.offsetTop - box.clientHeight / 3;
    }
  }, [at?.index, side]);

  const seek = (ms: number) => {
    const element = video.current;
    if (!element) return;
    element.currentTime = Math.min(duration, Math.max(0, ms)) / 1000;
    setT(element.currentTime * 1000);
  };
  const play = (from?: number) => {
    if (from !== undefined) seek(from);
    void video.current?.play();
  };
  const toggle = () => { const element = video.current; if (element) element.paused ? void element.play() : element.pause(); };
  const toggleLoop = () => setLoop(loop === undefined ? at?.index ?? steps[0]?.index : undefined);

  const writeNote = () => {
    video.current?.pause();
    if (full) void document.exitFullscreen();
    set({ side: "notes" });
    setTimeout(() => field.current?.focus());
  };
  const add = async (event: FormEvent) => {
    event.preventDefault();
    setAdding(true);
    try { await send<NoteView>("/api/notes", { workspace, name, ms: Math.round(t), text }); setText(""); await loadNotes(); refresh(); }
    catch (error) { toast((error as Error).message); }
    setAdding(false);
  };
  const resolve = async (note: NoteView) => {
    try { await send<NoteView>("/api/notes/resolve", { workspace, name, id: note.id, resolved: !note.resolved }); await loadNotes(); refresh(); }
    catch (error) { toast((error as Error).message); }
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target instanceof Element ? event.target : document.body;
      if (event.altKey || event.ctrlKey || event.metaKey || target.closest("input, textarea, select, [aria-label=Score], [role=slider], [role=dialog], [role=menu], .cm-editor")) return;
      if (event.key === " " && target.closest("button, a")) return;
      if (event.key === " " || event.key === "k" || event.key === "K") toggle();
      else if (event.key === "ArrowLeft") seek(t - SKIP_MS);
      else if (event.key === "ArrowRight") seek(t + SKIP_MS);
      else if (event.key === "l" || event.key === "L") toggleLoop();
      else if (event.key === "c" || event.key === "C") setCaptions(!captions);
      else if (event.key === "f" || event.key === "F") toggleFull();
      else if (event.key === "n" || event.key === "N") writeNote();
      else return;
      event.preventDefault();
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  });

  const levels = useLevels(url("video.mp4"));
  if (!reel) return problem ? <Notice>{problem}</Notice> : (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_380px]"><Skeleton className="aspect-video rounded-2xl" /><Skeleton className="hidden rounded-2xl xl:block" /></div>);

  const vtt = reel.files.some((file) => file.path === "captions.vtt");
  const open = notes?.notes.filter(({ resolved }) => !resolved) ?? [], done = notes?.notes.filter(({ resolved }) => resolved) ?? [];
  // A note's address names its moment.
  const startAt = Number(search.get("at") ?? 0);
  const row = (note: NoteView) => <NoteRow key={note.id} note={note} newest={notes?.version} go={() => { video.current?.pause(); seek(note.ms); }} resolve={() => resolve(note)} />;
  const handOver = () => navigator.clipboard?.writeText(notes!.request!).then(() => toast("Copied: paste it to your agent."), () => toast(notes!.request!));
  return (
    <div className="flex flex-col gap-5">
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div ref={stage} className={cn("panel flex min-w-0 flex-col overflow-hidden", full && "rounded-none bg-[#0d0e11]")}>
          <div className={cn("frame rounded-none shadow-none", full && "min-h-0 flex-1")}>
            <video ref={video} src={url("video.mp4")} preload="auto" playsInline onClick={toggle} onDoubleClick={toggleFull}
              onLoadedMetadata={() => { if (startAt) seek(startAt); }}
              onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)}
              aria-label={`${name}.reel`}>
              {vtt && <track kind="captions" src={url("captions.vtt")} srcLang="en" label="Captions" default />}
            </video>
            {looped && <span className="frame-chip pointer-events-none absolute top-3 left-3 z-5"><Repeat className="size-3" />Step {looped.index + 1}</span>}
            {!playing && t === 0 && <button onClick={toggle} aria-label="Play (Space)"
              className="absolute inset-0 m-auto grid size-16 place-items-center rounded-full bg-[#ffd400] text-[#0a0a0a] transition-colors hover:bg-[#ffe04d]">
              <Play className="size-7 translate-x-0.5 fill-current" /></button>}
          </div>
          <div className={cn("flex flex-col gap-1 px-4 pt-4 pb-3", full && "bg-card")}>
            <Timeline t={t} duration={duration} steps={steps} notes={open} levels={levels} seek={seek} />
            <div className="flex flex-wrap items-center gap-1">
              <Button size="icon" variant="now" className="mr-1 rounded-full" onClick={toggle} aria-label={playing ? "Pause (Space)" : "Play (Space)"}>
                {playing ? <Pause className="fill-current" /> : <Play className="translate-x-px fill-current" />}
              </Button>
              <Tool label="Back 5 s" keys="←" onClick={() => seek(t - SKIP_MS)}><Rewind /></Tool>
              <Tool label="Ahead 5 s" keys="→" onClick={() => seek(t + SKIP_MS)}><FastForward /></Tool>
              <span className="ml-2 tabular"><b className="font-medium">{clock(t)}</b><span className="text-ink-3"> / {clock(duration)}</span></span>
              <div className="ml-auto flex flex-wrap items-center gap-1">
                <Button variant="ghost" title="Write a note at the playhead (N)" onClick={writeNote}><MessageSquarePlus /><span className="max-sm:sr-only">Note</span></Button>
                <Choice label="Speed" idle="1" options={SPEEDS.map((one) => [String(one), `${one}×`] as [string, string])} value={String(speed)} onChange={(one) => setSpeed(Number(one))} />
                <Toggle pressed={loop !== undefined} onPressedChange={toggleLoop} aria-label="Loop the step under the playhead (L)" title="Loop the step under the playhead (L)"><Repeat /></Toggle>
                {vtt && <Toggle pressed={captions} onPressedChange={setCaptions} aria-label="Captions (C)" title="Captions (C)"><Captions /></Toggle>}
                <Tool label={full ? "Exit full screen" : "Full screen"} keys="F" onClick={toggleFull}>{full ? <Minimize /> : <Maximize />}</Tool>
              </div>
            </div>
          </div>
        </div>
        <aside aria-label="What is said, and the notes" className="panel flex min-h-0 flex-col overflow-hidden xl:h-0 xl:min-h-full">
          <div className="flex items-center gap-2 border-b border-border p-3">
            <Segments label="Beside the reel" value={side} onChange={(key) => set({ side: key === "notes" ? key : undefined, at: undefined })}
              options={[{ key: "said", label: "Transcript" }, { key: "notes", label: open.length ? `Notes ${open.length}` : "Notes" }]} />
            {side === "said" && at && <span className="ml-auto pr-1 text-xs text-ink-3 tabular">Step {at.index + 1} of {steps.length}</span>}
          </div>
          {side === "said" ? <ol ref={lines} className="relative min-h-0 flex-1 overflow-y-auto p-2 max-xl:max-h-96">
            {steps.map((step) => {
              const on = at?.index === step.index, noted = open.filter(({ ms }) => ms >= step.startMs && ms < step.endMs).length;
              return (
                <li key={step.index}>
                  <button onClick={() => play(step.startMs)} aria-current={on ? "true" : undefined}
                    className={cn("relative grid w-full grid-cols-[44px_minmax(0,1fr)_auto] items-baseline gap-2 rounded-lg py-2 pr-3 pl-4 text-left transition-colors hover:bg-accent/60",
                      on ? "bg-accent" : step.endMs <= t && "text-muted-foreground")}>
                    {on && <i aria-hidden className="absolute inset-y-2 left-1.5 w-0.5 rounded-full bg-you" />}
                    <span className={cn("text-xs tabular", on ? "text-foreground" : "text-ink-3")}>{length(step.startMs)}</span>
                    <span className={cn("leading-snug", !step.comment && "text-ink-3")}>{step.comment ?? `Step ${step.index + 1}, nothing said`}</span>
                    {noted > 0 && <span title={plural(noted, "note")} aria-label={plural(noted, "note")} className="size-2 self-center rounded-full bg-you" />}
                  </button>
                </li>
              );
            })}
          </ol> : <>
            <div className="min-h-0 flex-1 overflow-y-auto max-xl:max-h-96">
              {!open.length && <p className="px-6 py-12 text-center text-muted-foreground">Pause where something should change, and write what</p>}
              <ul className="divide-y divide-border">{open.map(row)}</ul>
              {done.length > 0 && <Collapsible className="group/done border-t border-border">
                <CollapsibleTrigger className="flex h-10 w-full items-center gap-2 px-5 text-[0.8125rem] text-muted-foreground hover:text-foreground">
                  {done.length} resolved<ChevronDown className="size-3.5 transition-transform group-data-[state=open]/done:rotate-180" /></CollapsibleTrigger>
                <CollapsibleContent><ul className="divide-y divide-border border-t border-border">{done.map(row)}</ul></CollapsibleContent>
              </Collapsible>}
            </div>
            <form onSubmit={add} className="flex flex-col gap-2 border-t border-border p-3">
              <label className="sr-only" htmlFor="note-text">A note at {length(t)}</label>
              <Textarea ref={field} id="note-text" rows={2} placeholder="What should change here?" value={text} onFocus={() => video.current?.pause()} onChange={(event) => setText(event.target.value)}
                onKeyDown={(event) => { if (event.key === "Enter" && (event.ctrlKey || event.metaKey) && text.trim()) void add(event); }} />
              <div className="flex items-center gap-2">
                {notes?.request && <Button type="button" variant="ghost" size="sm" onClick={handOver}><Copy />Hand {plural(open.length, "note")} to your agent</Button>}
                <Button type="submit" size="sm" className="ml-auto tabular" disabled={adding || !text.trim()}>Add at {length(t)}</Button>
              </div>
            </form>
          </>}
        </aside>
      </div>
      <p className="hidden items-center gap-1.5 px-1 text-xs text-ink-3 lg:flex">
        <Keys>Space</Keys> plays <Keys>←</Keys><Keys>→</Keys> 5 s <Keys>N</Keys> note <Keys>L</Keys> loop <Keys>C</Keys> captions <Keys>F</Keys> full screen
        {levels && levels !== "none" && <span className="ml-auto tabular">Sound: {levels.average.toFixed(1)} dBFS on average, {levels.peak.toFixed(1)} at most</span>}
      </p>
      <Collapsible className="group/score flex flex-col">
        <CollapsibleTrigger className="panel flex items-center gap-3 px-5 py-4 text-left transition-colors hover:bg-accent/50 group-data-[state=open]/score:mb-3">
          <span className="title">What happens when</span>
          <span className="truncate text-[0.8125rem] text-muted-foreground">Steps, comments, sounds, effects and cards on the reel's clock</span>
          <ChevronDown className="ml-auto size-4 text-ink-3 transition-transform group-data-[state=open]/score:rotate-180" aria-hidden />
        </CollapsibleTrigger>
        <CollapsibleContent>
          <ScoreView steps={steps} marks={reel.marks} duration={duration} playhead={t} current={at?.index} voiced
            empty="No steps" note="Click to go there" onSeek={(ms) => seek(ms)} />
        </CollapsibleContent>
      </Collapsible>
    </div>
  );
}

/** An icon button with its name as a tooltip. */
function Tool({ label, keys, children, onClick }: { label: string; keys?: string; children: ReactNode; onClick: () => void }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild><Button variant="ghost" size="icon" aria-label={keys ? `${label} (${keys})` : label} onClick={onClick}>{children}</Button></TooltipTrigger>
      <TooltipContent>{label}{keys && <span className="ml-1.5 opacity-70">{keys}</span>}</TooltipContent>
    </Tooltip>
  );
}

/** The reel's timeline: how loud it is, where each step starts and where the notes are, under the playhead. Pointing at it
 * shows the step there. */
function Timeline({ t, duration, steps, notes, levels, seek }: {
  t: number; duration: number; steps: ReturnType<typeof withPictures>; notes: NoteView[]; levels: Levels | "none" | undefined; seek: (ms: number) => void;
}) {
  const track = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<number | undefined>();
  const share = (ms: number) => `${(Math.min(duration, Math.max(0, ms)) / Math.max(1, duration)) * 100}%`;
  const msAt = (event: PointerEvent) => {
    const box = track.current!.getBoundingClientRect();
    return Math.min(1, Math.max(0, (event.clientX - box.left) / box.width)) * duration;
  };
  const onKey = (event: ReactKeyboardEvent) => {
    const to = event.key === "ArrowLeft" ? t - SKIP_MS : event.key === "ArrowRight" ? t + SKIP_MS : event.key === "Home" ? 0 : event.key === "End" ? duration : undefined;
    if (to === undefined) return;
    event.preventDefault();
    seek(to);
  };
  const bars = levels && levels !== "none" ? levels.bars : undefined;
  const wave = useMemo(() => bars?.map((db, i) => { const h = Math.max(5, Math.min(100, ((db + 54) / 54) * 100)); return <rect key={i} x={i + 0.16} width={0.68} y={50 - h / 2} height={h} />; }), [bars]);
  const played = `inset(0 ${100 - (t / Math.max(1, duration)) * 100}% 0 0)`;
  const over = hover === undefined ? undefined : steps.findLast((step) => step.startMs <= hover);
  return (
    <div className="relative pt-3">
      {notes.map((note) => <button key={note.id} style={{ left: share(note.ms) }} title={note.text} aria-label={`Note at ${length(note.ms)}: ${note.text}`} onClick={() => seek(note.ms)}
        className="absolute top-0 z-5 size-2.5 -translate-x-1/2 rounded-full bg-you ring-2 ring-card before:absolute before:-inset-1.5" />)}
      <div ref={track} role="slider" tabIndex={0} aria-label="Time" aria-valuemin={0} aria-valuemax={Math.round(duration / 1000)}
        aria-valuenow={Math.round(t / 1000)} aria-valuetext={`${clock(t)} of ${clock(duration)}`} onKeyDown={onKey}
        onPointerDown={(event) => { track.current!.setPointerCapture(event.pointerId); seek(msAt(event)); }}
        onPointerMove={(event) => { setHover(msAt(event)); if (track.current!.hasPointerCapture(event.pointerId)) seek(msAt(event)); }}
        onPointerLeave={() => setHover(undefined)}
        className="relative h-14 cursor-pointer touch-none rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring/60">
        {steps.map((step) => step.index > 0 && <i key={step.index} aria-hidden className="absolute inset-y-1 w-px bg-rule-2" style={{ left: share(step.startMs) }} />)}
        {wave ? [["fill-mark-2", undefined], ["fill-ink-2", played]].map(([color, clipPath]) => (
          <svg key={color} aria-hidden viewBox={`0 0 ${wave.length} 100`} preserveAspectRatio="none" className={cn("absolute inset-y-2 h-10 w-full", color)} style={{ clipPath }}>{wave}</svg>))
          : <><i className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-mark-2" /><i className="absolute top-1/2 left-0 h-1 -translate-y-1/2 rounded-full bg-ink-2" style={{ width: share(t) }} /></>}
        {hover !== undefined && <i aria-hidden className="absolute inset-y-0 w-px bg-ink-3" style={{ left: share(hover) }} />}
        <i aria-hidden className="absolute -inset-y-1 w-0.5 -translate-x-1/2 rounded-full bg-you" style={{ left: share(t) }} />
      </div>
      {hover !== undefined && <div className="pointer-events-none absolute bottom-full z-20 mb-1 flex w-52 flex-col gap-1.5 rounded-xl bg-popover p-1.5 text-xs text-popover-foreground shadow-lift" style={{ left: `clamp(0px, calc(${share(hover)} - 104px), calc(100% - 208px))` }}>
        {over?.picture && <img src={over.picture} alt="" className="aspect-video w-full rounded-lg bg-[#0d0e11] object-cover" onError={(event) => { event.currentTarget.hidden = true; }} />}
        <span className="flex items-baseline gap-2 px-1 pb-0.5"><span className="font-medium tabular">{clock(hover)}</span>{over && <span className="line-clamp-2 text-muted-foreground">{over.comment ?? `Step ${over.index + 1}`}</span>}</span>
      </div>}
    </div>
  );
}

interface Levels { bars: number[]; peak: number; average: number }

const dbfs = (value: number) => value > 0 ? 20 * Math.log10(value) : -Infinity;

/** The sound's level, half a second a bar, decoded in the browser: dBFS, not LUFS (decision 004). */
function useLevels(src: string): Levels | "none" | undefined {
  const [levels, setLevels] = useState<Levels | "none" | undefined>();
  useEffect(() => {
    let gone = false;
    const context = new AudioContext();
    fetch(src).then((response) => response.arrayBuffer()).then((bytes) => context.decodeAudioData(bytes)).then((audio) => {
      const step = Math.round(audio.sampleRate / 2);
      const channels = Array.from({ length: audio.numberOfChannels }, (_, i) => audio.getChannelData(i));
      const bars: number[] = [];
      let [peak, sum] = [0, 0];
      for (let start = 0; start < audio.length; start += step) {
        let squares = 0;
        const end = Math.min(audio.length, start + step);
        for (const data of channels) for (let i = start; i < end; i++) { const v = data[i]!; squares += v * v; peak = Math.max(peak, Math.abs(v)); }
        sum += squares;
        bars.push(dbfs(Math.sqrt(squares / ((end - start) * channels.length))));
      }
      if (!gone) setLevels({ bars, peak: dbfs(peak), average: dbfs(Math.sqrt(sum / (audio.length * channels.length))) });
    }).catch(() => { if (!gone) setLevels("none"); }).finally(() => void context.close());
    return () => { gone = true; };
  }, [src]);
  return levels === "none" || !levels?.bars.length ? levels && "none" : levels;
}
