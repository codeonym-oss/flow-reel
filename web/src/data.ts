// Talking to the studio's server from the screens: lists asked again while they show (GH-135 decision 001), changes sent
// as JSON (decision 002), and how sizes and times read.
import { useCallback, useEffect, useState } from "react";
import type { Problem, RunView } from "../../src/studio/api.ts";

const EVERY_MS = 2000;

/** A list from the server, asked again every 2 seconds while the page is visible. */
export function usePolled<T>(url: string, everyMs = EVERY_MS): { data?: T; error?: string; refresh: () => void } {
  const [state, setState] = useState<{ data?: T; error?: string }>({});
  const [tick, setTick] = useState(0);
  const refresh = useCallback(() => setTick((n) => n + 1), []);
  useEffect(() => {
    let stopped = false;
    const ask = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const response = await fetch(url);
        const body = await response.json() as T | Problem;
        if (stopped) return;
        if (response.ok) setState({ data: body as T });
        else setState((before) => ({ ...before, error: (body as Problem).error }));
      } catch { if (!stopped) setState((before) => ({ ...before, error: "the studio doesn't answer" })); }
    };
    ask();
    const every = setInterval(ask, everyMs);
    document.addEventListener("visibilitychange", ask);
    return () => { stopped = true; clearInterval(every); document.removeEventListener("visibilitychange", ask); };
  }, [url, tick, everyMs]);
  return { ...state, refresh };
}

/** Sends a change; throws its problem's message when it is refused. */
export async function send<T>(url: string, body: unknown): Promise<T> {
  const response = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const answer = await response.json().catch(() => ({ error: `the studio answered ${response.status}` })) as T | Problem;
  if (!response.ok) throw new Error((answer as Problem).error);
  return answer as T;
}

export function size(bytes: number): string {
  if (bytes >= 1e9) return `${(bytes / 1e9).toFixed(1)} GB`;
  if (bytes >= 1e6) return `${Math.round(bytes / 1e6)} MB`;
  if (bytes >= 1e3) return `${Math.round(bytes / 1e3)} KB`;
  return bytes ? `${bytes} B` : "nothing";
}

export function took(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const hours = Math.floor(s / 3600), minutes = Math.floor(s / 60) % 60, rest = String(s % 60).padStart(2, "0");
  return hours ? `${hours}:${String(minutes).padStart(2, "0")}:${rest}` : `${minutes}:${rest}`;
}

/** A time of day today, or the day and time before. */
export function when(iso: string, now = new Date()): string {
  const at = new Date(iso);
  const time = at.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
  return at.toDateString() === now.toDateString() ? time : `${at.toLocaleDateString(undefined, { day: "numeric", month: "short" })} ${time}`;
}

/** What a run is doing, in the words the lists use. */
export type Shown = RunView["state"] | "waiting";
export const shown = (run: RunView): Shown => run.waiting ? "waiting" : run.state;
export const isGoing = (run: RunView) => run.state === "queued" || run.state === "running" || run.state === "held";

/** A run's state in a few words. */
export function label(run: RunView): string {
  if (run.waiting) return `waiting${run.waiting.behind ? ` for ${run.waiting.behind}` : ""}`;
  if (isGoing(run)) return run.phase ? `${run.state} · ${run.phase}` : run.state;
  if (run.resume) return `${run.state} · resumable`;
  return run.state;
}

/** The day of a moment, as a heading: Today, Yesterday, or the date. */
export function dayOf(iso: string, now = new Date()): string {
  const at = new Date(iso), yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (at.toDateString() === now.toDateString()) return "Today";
  if (at.toDateString() === yesterday.toDateString()) return "Yesterday";
  return at.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long", ...(at.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }) });
}

/** A script's name for people: its own name, and the folder it is in. A folder named like its script says nothing. */
export function nameOf(script: string): { title: string; folder?: string } {
  const parts = script.split("/"), title = parts.pop()!;
  if (parts.at(-1) === title) parts.pop();
  return parts.length ? { title, folder: parts.join("/") } : { title };
}

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** A reel's length: `4:33`. */
export const length = (ms: number) => { const s = Math.round(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };

/** Groups in the order their first member comes. */
export function groupBy<T>(items: T[], by: (item: T) => string): { key: string; items: T[] }[] {
  const groups = new Map<string, T[]>();
  for (const item of items) { const key = by(item), group = groups.get(key); if (group) group.push(item); else groups.set(key, [item]); }
  return [...groups].map(([key, items]) => ({ key, items }));
}

/** A long time in words: "13 h 49 min", "4 min", "38 s". */
export function lasting(seconds: number): string {
  if (seconds < 60) return `${Math.round(seconds)} s`;
  const minutes = Math.round(seconds / 60);
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h${minutes % 60 ? ` ${minutes % 60} min` : ""}`;
}
