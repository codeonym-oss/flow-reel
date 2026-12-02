// A reel's page (GH-155): the reel in the project's output folder played with its transcript and its score (GH-140
// decisions 001 to 004), the script that makes it, and its files checked against the manifest.
import { type KeyboardEvent as ReactKeyboardEvent, type PointerEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { AudioLines, Captions, ChevronDown, Clock, FastForward, HardDrive, ListOrdered, Maximize, Minimize, Pause, Play, Repeat, Rewind, Rows3, ScrollText } from "lucide-react";
import type { ReelView } from "../../src/studio/api.ts";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Skeleton } from "@/components/ui/skeleton";
import { Toggle } from "@/components/ui/toggle";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Figure, Keys, Notice } from "@/components/studio";
import { cn } from "@/lib/utils";
import { size } from "./data.ts";
import { ScoreView, clock, withPictures } from "./score.tsx";

const SPEEDS = [0.5, 1, 1.5, 2];
const SKIP_MS = 5000;

/** A reel's file; with `run`, the file of that version (GH-184). */
export const reelUrl = (workspace: string, name: string, path: string, run?: string) =>
  `/api/reel-file?workspace=${encodeURIComponent(workspace)}&name=${encodeURIComponent(name)}&path=${encodeURIComponent(path)}${run ? `&run=${encodeURIComponent(run)}` : ""}`;

export function Replay({ workspace, name }: { workspace: string; name: string }) {
  const url = (path: string) => reelUrl(workspace, name, path);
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
  }, [at?.index]);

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

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target instanceof Element ? event.target : document.body;
      if (event.altKey || event.ctrlKey || event.metaKey || target.closest("input, textarea, select, [aria-label=Score], [role=slider], [role=dialog], .cm-editor")) return;
      if (event.key === " " && target.closest("button, a")) return;
      if (event.key === " " || event.key === "k" || event.key === "K") toggle();
      else if (event.key === "ArrowLeft") seek(t - SKIP_MS);
      else if (event.key === "ArrowRight") seek(t + SKIP_MS);
      else if (event.key === "l" || event.key === "L") toggleLoop();
      else if (event.key === "c" || event.key === "C") setCaptions(!captions);
      else if (event.key === "f" || event.key === "F") toggleFull();
      else return;
      event.preventDefault();
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  });

  if (!reel) return problem ? <Notice>{problem}</Notice> : (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
      <Skeleton className="aspect-video rounded-xl" /><Skeleton className="hidden rounded-xl xl:block" />
    </div>);

  const vtt = reel.files.some((file) => file.path === "captions.vtt");
  const through = (step: { startMs: number; endMs: number }) => `${Math.min(100, Math.max(0, ((t - step.startMs) / Math.max(1, step.endMs - step.startMs)) * 100))}%`;
  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div ref={stage} className={cn("flex min-w-0 flex-col gap-3", full && "justify-center bg-background p-6")}>
          <div className={cn("frame", full && "min-h-0 flex-1")}>
            <video ref={video} src={url("video.mp4")} preload="auto" playsInline onClick={toggle} onDoubleClick={toggleFull}
              onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)}
              aria-label={`${name}.reel`}>
              {vtt && <track kind="captions" src={url("captions.vtt")} srcLang="en" label="Captions" default />}
            </video>
            <div className="pointer-events-none absolute top-3 left-3 z-5 flex gap-2">
              <span className="frame-chip tabular">{clock(t)}</span>
              {looped && <span className="frame-chip"><Repeat className="size-3" />Step {looped.index + 1}</span>}
              {speed !== 1 && <span className="frame-chip">{speed}×</span>}
            </div>
            {!playing && t === 0 && <button onClick={toggle} aria-label="Play (Space)"
              className="absolute inset-0 m-auto grid size-16 place-items-center rounded-full bg-[#ffd400] text-[#0a0a0a] shadow-2xl shadow-black/50 transition-transform hover:scale-105">
              <Play className="size-7 translate-x-0.5 fill-current" /></button>}
          </div>
          <Transport t={t} duration={duration} steps={steps} playing={playing} speed={speed} captions={captions} vtt={vtt}
            looping={loop !== undefined} toggle={toggle} seek={seek} setSpeed={setSpeed} setCaptions={setCaptions} toggleLoop={toggleLoop} full={full} toggleFull={toggleFull} />
          {!full && <Level src={url("video.mp4")} duration={duration} t={t} seek={seek} />}
        </div>
        <aside aria-label="The reel's transcript" className="flex min-h-0 flex-col overflow-hidden rounded-xl border border-border bg-card xl:h-0 xl:min-h-full">
          <div className="grid grid-cols-3 divide-x divide-border border-b border-border">
            <Figure icon={Clock} label="Length" value={clock(duration)} className="px-3" />
            <Figure icon={HardDrive} label="Size" value={size(reel.bytes)} className="px-3" />
            <Figure icon={ListOrdered} label="Steps" value={steps.length} className="px-3" />
          </div>
          <div className="flex items-center justify-between border-b border-border px-4 py-2.5">
            <span className="flex items-center gap-2 text-sm font-medium"><ScrollText className="size-4 text-ink-3" aria-hidden />Transcript</span>
            {at && <span className="font-mono text-2xs text-muted-foreground tabular">step {at.index + 1} of {steps.length}</span>}
          </div>
          <ol ref={lines} className="relative min-h-0 flex-1 overflow-y-auto p-1.5 max-xl:max-h-96">
            {steps.map((step) => {
              const on = at?.index === step.index;
              return (
                <li key={step.index}>
                  <button onClick={() => play(step.startMs)} aria-current={on ? "true" : undefined}
                    className={cn("relative grid w-full grid-cols-[52px_minmax(0,1fr)] items-baseline gap-2 overflow-hidden rounded-md px-2.5 py-2 text-left text-sm transition-colors hover:bg-accent",
                      on ? "bg-now-soft text-foreground" : step.endMs <= t ? "text-muted-foreground" : "text-foreground")}>
                    <span className={cn("font-mono text-2xs tabular", on ? "font-semibold text-now" : "text-ink-3")}>{clock(step.startMs)}</span>
                    <span className="leading-snug">{step.comment ?? <span className="text-muted-foreground italic">Step {step.index + 1}, no comment</span>}</span>
                    {on && <i aria-hidden className="absolute bottom-0 left-0 h-0.5 bg-now" style={{ width: through(step) }} />}
                  </button>
                </li>
              );
            })}
          </ol>
        </aside>
      </div>
      <Collapsible className="group/score flex flex-col">
        <CollapsibleTrigger className="flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 text-left transition-colors hover:border-ink-3 group-data-[state=open]/score:mb-3">
          <span className="grid size-8 place-items-center rounded-lg bg-raised text-ink-2"><Rows3 className="size-4" aria-hidden /></span>
          <span className="flex flex-col">
            <span className="text-sm font-medium">What happens when</span>
            <span className="text-xs text-muted-foreground">The score: steps, comments, sounds, effects and cards, on the reel's clock</span>
          </span>
          <ChevronDown className="ml-auto size-4 text-ink-3 transition-transform group-data-[state=open]/score:rotate-180" aria-hidden />
        </CollapsibleTrigger>
        <CollapsibleContent>
          <ScoreView steps={steps} marks={reel.marks} duration={duration} playhead={t} current={at?.index} voiced
            empty="No steps" note="· on the reel's clock · click to go there" onSeek={(ms) => seek(ms)} />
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

function Transport({ t, duration, steps, playing, speed, captions, vtt, looping, toggle, seek, setSpeed, setCaptions, toggleLoop, full, toggleFull }: {
  t: number; duration: number; steps: { index: number; startMs: number }[]; playing: boolean; speed: number; captions: boolean; vtt: boolean;
  looping: boolean; toggle: () => void; seek: (ms: number) => void; setSpeed: (speed: number) => void; setCaptions: (on: boolean) => void; toggleLoop: () => void;
  full: boolean; toggleFull: () => void;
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
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-border bg-card px-3 pt-3 pb-2">
      <div ref={track} role="slider" tabIndex={0} aria-label="Time" aria-valuemin={0} aria-valuemax={Math.round(duration / 1000)}
        aria-valuenow={Math.round(t / 1000)} aria-valuetext={`${clock(t)} of ${clock(duration)}`} onKeyDown={onKey}
        onPointerDown={(event) => { track.current!.setPointerCapture(event.pointerId); seek(msAt(event)); }}
        onPointerMove={(event) => { setHover(msAt(event)); if (track.current!.hasPointerCapture(event.pointerId)) seek(msAt(event)); }}
        onPointerLeave={() => setHover(undefined)}
        className="group/track relative h-5 cursor-pointer touch-none rounded outline-none focus-visible:ring-2 focus-visible:ring-ring/60">
        <div className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-rule transition-[height] group-hover/track:h-1.5" />
        {steps.map((step) => <i key={step.index} aria-hidden className="absolute top-1/2 h-2.5 w-px -translate-y-1/2 bg-ink-3/70" style={{ left: share(step.startMs) }} />)}
        <div className="absolute top-1/2 left-0 h-1 -translate-y-1/2 rounded-full bg-you transition-[height] group-hover/track:h-1.5" style={{ width: share(t) }} />
        <div className="absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-you bg-background shadow transition-transform group-hover/track:scale-110" style={{ left: share(t) }} />
        {hover !== undefined && <span className="pointer-events-none absolute -top-7 -translate-x-1/2 rounded bg-popover px-1.5 py-0.5 font-mono text-2xs text-popover-foreground shadow ring-1 ring-border" style={{ left: share(hover) }}>{clock(hover)}</span>}
      </div>
      <div className="flex flex-wrap items-center gap-x-1 gap-y-2">
        <Tool label="Back 5 s" keys="←" onClick={() => seek(t - SKIP_MS)}><Rewind /></Tool>
        <Button size="icon" variant="brand" className="size-9 rounded-full" onClick={toggle} aria-label={playing ? "Pause (Space)" : "Play (Space)"}>
          {playing ? <Pause className="fill-current" /> : <Play className="translate-x-px fill-current" />}
        </Button>
        <Tool label="Ahead 5 s" keys="→" onClick={() => seek(t + SKIP_MS)}><FastForward /></Tool>
        <span className="ml-2 font-mono text-xs tabular"><b className="font-medium">{clock(t)}</b><span className="text-muted-foreground"> / {clock(duration)}</span></span>
        <div className="ml-auto flex flex-wrap items-center gap-1.5">
          <ToggleGroup type="single" size="sm" variant="outline" value={String(speed)} onValueChange={(v) => { if (v) setSpeed(Number(v)); }} aria-label="Speed">
            {SPEEDS.map((s) => <ToggleGroupItem key={s} value={String(s)} className="px-2 font-mono text-xs">{s}×</ToggleGroupItem>)}
          </ToggleGroup>
          <Toggle size="sm" variant="outline" pressed={looping} onPressedChange={toggleLoop} title="Loop the step under the playhead (L)"><Repeat />Loop step</Toggle>
          {vtt && <Toggle size="sm" variant="outline" pressed={captions} onPressedChange={setCaptions} title="Captions (C)"><Captions />Captions</Toggle>}
          <Toggle size="sm" variant="outline" pressed={full} onPressedChange={toggleFull} title={full ? "Exit full screen (F or Esc)" : "Full screen (F)"}>
            {full ? <Minimize /> : <Maximize />}{full ? "Exit full screen" : "Full screen"}</Toggle>
        </div>
      </div>
      <p className="hidden items-center gap-1.5 text-2xs text-muted-foreground lg:flex">
        <Keys>Space</Keys> plays · <Keys>←</Keys><Keys>→</Keys> 5 s · <Keys>L</Keys> loops · <Keys>C</Keys> captions · <Keys>F</Keys> full screen
      </p>
    </div>
  );
}

interface Levels { bars: number[]; peak: number; average: number }

const dbfs = (value: number) => value > 0 ? 20 * Math.log10(value) : -Infinity;

/** The sound's level, half a second a bar, decoded in the browser: dBFS, not LUFS (decision 004). */
function Level({ src, duration, t, seek }: { src: string; duration: number; t: number; seek: (ms: number) => void }) {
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
  const head = (text: string) => (
    <div className="flex items-center justify-between gap-3">
      <span className="flex items-center gap-2 text-xs font-medium"><AudioLines className="size-3.5 text-ink-3" aria-hidden />Sound</span>
      <span className="font-mono text-2xs text-muted-foreground tabular">{text}</span>
    </div>);
  if (levels === undefined) return <div className="flex flex-col gap-2 rounded-xl border border-border bg-card p-3">{head("measuring…")}<Skeleton className="h-12" /></div>;
  if (levels === "none" || !levels.bars.length) return <div className="rounded-xl border border-border bg-card p-3">{head("no sound to measure")}</div>;
  const height = (db: number) => Math.max(4, Math.min(100, ((db + 60) / 60) * 100));
  const now = Math.floor(t / 500);
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-border bg-card p-3">
      {head(`average ${levels.average.toFixed(1)} dBFS · peak ${levels.peak.toFixed(1)} dBFS`)}
      <svg className="h-12 w-full cursor-pointer" viewBox={`0 0 ${levels.bars.length} 100`} preserveAspectRatio="none" role="img"
        aria-label={`Sound level every half second; average ${levels.average.toFixed(1)} dBFS, peak ${levels.peak.toFixed(1)} dBFS`}
        onClick={(event) => { const box = event.currentTarget.getBoundingClientRect(); seek(((event.clientX - box.left) / box.width) * duration); }}>
        {levels.bars.map((db, i) => { const h = height(db); return <rect key={i} x={i + 0.18} width={0.64} y={50 - h / 2} height={h}
          className={i < now ? "fill-ink-2" : i === now ? "fill-you" : "fill-rule"} />; })}
      </svg>
    </div>
  );
}
