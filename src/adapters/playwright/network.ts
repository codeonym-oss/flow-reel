// The network-idle wait before each step (story decision 009). Playwright's "networkidle" load state only covers the
// document's first load, so fetches a step starts in the same page are counted here instead.
import type { Page, Request } from "playwright";

const QUIET_MS = 500;
const TIMEOUT_MS = 10_000;
const POLL_MS = 50;
// How far a gap may stray from the one before and still keep a request's period.
const PERIOD_TOLERANCE = { ms: 50, share: 0.1 };

// A prefetch only warms a cache for a page the viewer may open next: nothing on screen waits for it. An app that
// prefetches every link it shows (Next.js does) would otherwise keep the page loading for seconds after each step.
const prefetch = (request: Request) => {
  const headers = request.headers();
  return headers["next-router-prefetch"] === "1" ||
    headers["sec-purpose"]?.startsWith("prefetch") === true || headers["purpose"] === "prefetch";
};

export interface NetworkOptions {
  clock?: { now(): number };
  sleep?: (ms: number) => Promise<void>;
}

export function trackNetwork(page: Page, options: NetworkOptions = {}) {
  const clock = options.clock ?? performance;
  const sleep = options.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  let inFlight = 0;
  let lastChange = -Infinity;
  const counting = new WeakSet<Request>();
  // When each request (method and URL) last started, and the gap before that.
  const starts = new Map<string, { at: number; gap?: number }>();
  // An app that polls starts a request every few seconds forever, so the page would never go quiet. A request that
  // starts again after the same gap as the time before keeps a period and isn't waited for; one that breaks the period,
  // such as a refresh a step asked for, is. A server-sent event stream stays open for the life of the page.
  const polled = (request: Request) => {
    const key = `${request.method()} ${request.url()}`;
    const now = clock.now();
    const before = starts.get(key);
    const gap = before ? now - before.at : undefined;
    starts.set(key, { at: now, gap });
    return gap !== undefined && before?.gap !== undefined &&
      Math.abs(gap - before.gap) <= Math.max(PERIOD_TOLERANCE.ms, before.gap * PERIOD_TOLERANCE.share);
  };
  page.on("request", (request) => {
    if (request.resourceType() === "eventsource" || prefetch(request) || polled(request)) return;
    counting.add(request);
    inFlight++;
    lastChange = clock.now();
  });
  const settled = (request: Request) => {
    if (!counting.delete(request)) return;
    inFlight = Math.max(0, inFlight - 1);
    lastChange = clock.now();
  };
  page.on("requestfinished", settled);
  page.on("requestfailed", settled);

  return {
    /** Resolves to true once nothing has loaded for 500 ms, or to false after 10 s of activity. */
    async idle(): Promise<boolean> {
      const deadline = clock.now() + TIMEOUT_MS;
      while (inFlight > 0 || clock.now() - lastChange < QUIET_MS) {
        if (clock.now() >= deadline) return false;
        await sleep(POLL_MS);
      }
      return true;
    },
  };
}
