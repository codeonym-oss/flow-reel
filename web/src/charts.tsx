// The studio's charts: runs per day by how they ended, one day's turns at heavy work, and rows with a bar.
import { type ReactNode, useEffect, useRef, useState } from "react";
import type { TurnView } from "../../src/studio/api.ts";
import { cn } from "@/lib/utils";
import { plural, took, when } from "./data.ts";
import type { DayRuns } from "./runs.ts";

/** The first round number at or over `top`. */
const roundUp = (top: number) => { const ten = 10 ** Math.floor(Math.log10(Math.max(1, top))); return [1, 2, 4, 5, 10].map((n) => n * ten).find((n) => n >= top)!; };
const dayWord = (at: number, more: Intl.DateTimeFormatOptions = {}) => new Date(at).toLocaleDateString(undefined, { day: "numeric", month: "short", ...more });

/** Runs started each day, stacked by how they ended; the day under the pointer says its numbers. */
export function RunsPerDay({ days, height = 240 }: { days: DayRuns[]; height?: number }) {
  const [on, setOn] = useState<number>();
  const total = (day: DayRuns) => day.done + day.failed + day.other;
  const top = Math.max(2, roundUp(Math.max(...days.map(total))));
  const day = on === undefined ? undefined : days[on];
  const all = days.reduce((sum, one) => ({ done: sum.done + one.done, failed: sum.failed + one.failed, other: sum.other + one.other }), { done: 0, failed: 0, other: 0 });
  const said = day ?? all;
  const every = Math.ceil(days.length / 7);
  const parts = [["other", "bg-mark-2", "Stopped or cancelled"], ["failed", "bg-fail", "Failed"], ["done", "bg-mark", "Done"]] as const;
  return (
    <figure className="flex flex-col gap-4">
      <figcaption className="flex flex-wrap items-baseline gap-x-5 gap-y-1">
        <span className="title text-2xl tabular">{plural(said.done + said.failed + said.other, "run")}</span>
        <span className="text-[0.8125rem] text-muted-foreground">{day ? dayWord(day.at, { weekday: "long" }) : `in ${days.length} days`}</span>
        <span className="ml-auto flex flex-wrap gap-x-4 text-xs text-muted-foreground">
          {[...parts].reverse().map(([key, color, name]) => (all[key] > 0 || key === "done") && <span key={key} className="flex items-center gap-1.5"><i aria-hidden className={cn("size-2 rounded-[2px]", color)} />{name}<b className="font-medium text-foreground tabular">{said[key]}</b></span>)}
        </span>
      </figcaption>
      <div className="relative" style={{ height }} onPointerLeave={() => setOn(undefined)}>
        {[1, 0.5].map((share) => <div key={share} aria-hidden className="absolute inset-x-0 border-t border-rule-2" style={{ bottom: `${share * 100}%` }}><span className="absolute top-1 right-0 text-2xs text-ink-3 tabular">{top * share}</span></div>)}
        <div className="absolute inset-0 flex items-end border-b border-border pr-7">
          {days.map((one, i) => (
            <div key={one.at} onPointerEnter={() => setOn(i)} className="flex h-full min-w-0 flex-1 items-end justify-center" aria-hidden>
              <div className={cn("flex h-full w-[62%] max-w-7 flex-col justify-end gap-0.5 transition-opacity", on !== undefined && on !== i && "opacity-45")}>
                {parts.map(([key, color], part) => one[key] > 0 && <i key={key} className={cn("block min-h-0.5 w-full", color, parts.slice(0, part).every(([above]) => !one[above]) && "rounded-t-[4px]")} style={{ height: `${one[key] / top * 100}%` }} />)}
              </div>
            </div>))}
        </div>
      </div>
      <div aria-hidden className="-mt-2 flex pr-7 text-2xs text-ink-3">{days.map((one, i) => <span key={one.at} className="flex min-w-0 flex-1 justify-center overflow-visible whitespace-nowrap">{(days.length - 1 - i) % every === 0 && (i === days.length - 1 ? "Today" : dayWord(one.at))}</span>)}</div>
      <table className="sr-only"><caption>Runs started each day</caption><thead><tr><th>Day</th><th>Done</th><th>Failed</th><th>Stopped or cancelled</th></tr></thead>
        <tbody>{days.map((one) => <tr key={one.at}><th>{dayWord(one.at)}</th><td>{one.done}</td><td>{one.failed}</td><td>{one.other}</td></tr>)}</tbody></table>
    </figure>
  );
}

/** A name, its number, and a bar as long as its share of the largest. */
export function BarRow({ title, line, value, share, part, href }: { title: ReactNode; line?: ReactNode; value: ReactNode; share: number; part?: number; href?: string }) {
  const body = <>
    <span className="flex items-baseline gap-3"><span className="truncate font-medium">{title}</span>{line && <span className="truncate text-xs text-ink-3">{line}</span>}<span className="ml-auto shrink-0 tabular">{value}</span></span>
    <span aria-hidden className="flex h-1.5 gap-0.5 overflow-hidden rounded-full"><i className="rounded-full bg-mark" style={{ width: `${Math.max(1, share * (1 - (part ?? 0)) * 100)}%` }} />{!!part && <i className="rounded-full bg-fail" style={{ width: `${share * part * 100}%` }} />}</span>
  </>;
  return <li>{href ? <a href={href} className="flex flex-col gap-2 px-5 py-3 transition-colors hover:bg-accent/50">{body}</a> : <div className="flex flex-col gap-2 px-5 py-3">{body}</div>}</li>;
}

const HOUR = 3600_000;
const DID: Record<string, string> = { record: "Recording", voice: "Voicing", render: "Rendering", check: "Checking", gif: "Making GIFs", reframe: "Reframing" };

/** One day of heavy work, one line for each workspace, under a playhead when the day is today. */
export function DayScore({ day, turns, rows }: { day: number; turns: TurnView[]; rows: { id: string; title: string }[] }) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(900);
  const [on, setOn] = useState<TurnView>();
  useEffect(() => {
    const seen = new ResizeObserver(([entry]) => setWidth(Math.max(560, Math.floor(entry!.contentRect.width))));
    if (box.current) seen.observe(box.current);
    return () => seen.disconnect();
  }, []);
  const now = Date.now(), next = new Date(day); next.setDate(next.getDate() + 1);
  const today = now >= day && now < next.getTime(), ends = turns.map(({ to }) => (to ? Date.parse(to) : now));
  const floor = (t: number) => Math.floor(t / HOUR) * HOUR, ceil = (t: number) => Math.ceil(t / HOUR) * HOUR;
  const start = Math.max(day, floor(Math.min(...turns.map(({ from }) => Date.parse(from)), today ? now - HOUR : Infinity)));
  const end = Math.max(start + HOUR, Math.min(next.getTime(), ceil(Math.max(...ends, today ? now + 1 : 0))));
  const left = 148, right = 8, top = 28, row = 36, bottom = top + rows.length * row;
  const x = (t: number) => left + (Math.min(end, Math.max(start, t)) - start) / (end - start) * (width - left - right);
  const hours = Array.from({ length: Math.round((end - start) / HOUR) + 1 }, (_, i) => start + i * HOUR), every = Math.ceil(56 / Math.max(1, x(start + HOUR) - x(start)));
  const time = (t: number) => new Date(t).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
  return (
    <div className="flex flex-col gap-2">
      <div className="overflow-x-auto" ref={box}>
        <svg width={width} height={bottom + 4} role="img" aria-label={`Turns at heavy work: ${plural(turns.filter(({ kind }) => kind === "turn").length, "turn")}`} onPointerLeave={() => setOn(undefined)}>
          {hours.map((t, i) => <g key={t}><line x1={x(t)} x2={x(t)} y1={top - 6} y2={bottom} stroke="var(--rule-2)" />{i % every === 0 && t < end && <text x={x(t) + 4} y="14" className="fill-ink-3 text-2xs tabular">{time(t)}</text>}</g>)}
          {rows.map(({ id, title }, i) => <g key={id}><line x1="0" x2={width} y1={top + i * row} y2={top + i * row} stroke="var(--rule-2)" /><text x="0" y={top + i * row + 23} className="fill-ink-2 text-xs">{title.length > 21 ? `${title.slice(0, 20)}…` : title}</text></g>)}
          {turns.map((turn, i) => {
            const at = rows.findIndex(({ id }) => id === turn.workspace), a = x(Date.parse(turn.from)), b = x(turn.to ? Date.parse(turn.to) : now);
            return at >= 0 && <rect key={i} x={a} y={top + at * row + 10} width={Math.max(3, b - a - 1)} height={16} rx={Math.min(4, Math.max(1.5, (b - a) / 3))} onPointerEnter={() => setOn(turn)}
              className={cn("transition-opacity", turn.kind === "wait" ? "fill-transparent stroke-ink-3 [stroke-dasharray:3_2]" : turn.state === "failed" ? "fill-fail" : turn.to ? "fill-mark" : "fill-you", on && on !== turn && "opacity-40")} />;
          })}
          {today && <g><line x1={x(now)} x2={x(now)} y1={top - 8} y2={bottom} stroke="var(--now)" strokeWidth="1.5" /><circle cx={x(now)} cy={top - 8} r="3.5" fill="var(--you)" /></g>}
        </svg>
      </div>
      <p className="h-5 truncate text-[0.8125rem] text-muted-foreground tabular">{on ? <><span className="font-medium text-foreground">{on.run}</span> {on.kind === "wait" ? `waited to ${on.phase}` : (DID[on.phase] ?? on.phase).toLowerCase()} for {took(((on.to ? Date.parse(on.to) : now) - Date.parse(on.from)) / 1000)}, from {when(on.from)}</>
        : "One run at a time records, voices on this computer or renders. Point at a turn for its run."}</p>
    </div>
  );
}
