import { EventEmitter } from "node:events";
import { describe, expect, it } from "vitest";
import type { Page } from "playwright";
import { trackNetwork } from "../../src/adapters/playwright/network.ts";

// A page that only emits request events, at times scheduled on a fake clock that sleep() moves forward.
type Event = "request" | "requestfinished" | "requestfailed";
const request = (url = "/api/items", resourceType = "fetch", headers: Record<string, string> = {}) =>
  ({ method: () => "GET", url: () => url, resourceType: () => resourceType, headers: () => headers });

function fakePage(schedule: readonly (readonly [at: number, event: Event, request: ReturnType<typeof request>])[] = []) {
  const page = new EventEmitter();
  let now = 0;
  const sleep = async (ms: number) => {
    const until = now + ms;
    for (const [at, event, r] of schedule.filter(([at]) => at > now && at <= until)) {
      now = at;
      page.emit(event, r);
    }
    now = until;
  };
  const network = trackNetwork(page as unknown as Page, { clock: { now: () => now }, sleep });
  return { page, network, clock: { now: () => now }, sleep };
}

// A poll of `url` every `period` ms from `from`, each taking 100 ms.
const polls = (url: string, period: number, from: number, count: number) =>
  Array.from({ length: count }, (_, i) => {
    const r = request(url);
    return [[from + i * period, "request", r], [from + i * period + 100, "requestfinished", r]] as const;
  }).flat();

describe("trackNetwork", () => {
  it("is idle at once when nothing is loading", async () => {
    const { network, clock } = fakePage();
    expect(await network.idle()).toBe(true);
    expect(clock.now()).toBe(0);
  });

  it("waits for requests a step started, then 500 ms of quiet", async () => {
    const [a, b] = [request("/a"), request("/b")];
    const { page, network, clock } = fakePage([[300, "requestfinished", a], [400, "request", b], [900, "requestfailed", b]]);
    page.emit("request", a);
    expect(await network.idle()).toBe(true);
    expect(clock.now()).toBeGreaterThanOrEqual(1400);
    expect(clock.now()).toBeLessThan(1500);
  });

  it("gives up after 10 s of activity and says so", async () => {
    const { page, network, clock } = fakePage();
    page.emit("request", request());
    expect(await network.idle()).toBe(false);
    expect(clock.now()).toBeGreaterThanOrEqual(10_000);
  });

  it("ignores server-sent event streams, which stay open for the life of the page", async () => {
    const { page, network, clock } = fakePage();
    page.emit("request", request("/events", "eventsource"));
    expect(await network.idle()).toBe(true);
    expect(clock.now()).toBe(0);
  });

  it("stops waiting for a request once it repeats on a steady period, as an app that polls does", async () => {
    // Three polls a period apart, offset so that one starts every 300 ms: never 500 ms of quiet.
    const schedule = [...polls("/runs", 900, 0, 20), ...polls("/reels", 900, 300, 20), ...polls("/settings", 900, 600, 20)]
      .sort(([a], [b]) => a - b);
    const { network, clock, sleep } = fakePage(schedule);
    expect(await network.idle()).toBe(true);
    // Each is waited for until its second gap matches its first: the last one waited for ends at 1600 ms.
    expect(clock.now()).toBeLessThan(1600 + 500 + 100);
    await sleep(3000);
    const at = clock.now();
    expect(await network.idle()).toBe(true);
    expect(clock.now() - at).toBeLessThanOrEqual(100);
  });

  it("waits for a polled request that a step started off its period", async () => {
    const refresh = request("/runs");
    const { page, network, clock, sleep } = fakePage([...polls("/runs", 2000, 0, 10), [5000, "requestfinished", refresh]]);
    await sleep(4500);
    page.emit("request", refresh);
    expect(await network.idle()).toBe(true);
    expect(clock.now()).toBeGreaterThanOrEqual(5500);
  });

  it("ignores prefetches, which only warm a cache for a page the viewer may open next", async () => {
    const { page, network, clock } = fakePage();
    page.emit("request", request("/chats/1?_rsc=a", "fetch", { "next-router-prefetch": "1" }));
    page.emit("request", request("/chats/2", "document", { "sec-purpose": "prefetch" }));
    page.emit("request", request("/chats/3", "other", { purpose: "prefetch" }));
    expect(await network.idle()).toBe(true);
    expect(clock.now()).toBe(0);
  });
});
