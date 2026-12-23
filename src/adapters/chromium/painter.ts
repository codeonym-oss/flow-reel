// The card painter (GH-76 decisions 003 and 007): a headless Chromium draws each card or overlay page at the reel's
// size with its clock frozen (Playwright's clock fakes timers, `Date`, `performance` and `requestAnimationFrame`),
// seeks every CSS and Web animation to the frame's time, and screenshots it. Only what the request serves loads: the
// network is off. A frame where nothing moved or changed since the last one is said to show that frame's file.
import { readFileSync, statSync, writeFileSync } from "node:fs";
import { extname } from "node:path";
import type { CardPainter } from "../../composer/ports.ts";
import { drawing } from "./gpu.ts";

const TYPES: Record<string, string> = {
  ".html": "text/html", ".htm": "text/html", ".css": "text/css", ".js": "text/javascript", ".mjs": "text/javascript",
  ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg",
  ".webp": "image/webp", ".gif": "image/gif", ".avif": "image/avif", ".woff2": "font/woff2", ".woff": "font/woff",
  ".ttf": "font/ttf", ".otf": "font/otf",
};

/** How long a page's window.flowReelReady may take, in real time. */
const READY_MS = 30_000;

export const chromiumPainter: CardPainter = {
  async open() {
    const browser = await (await drawing()).launch();
    return {
      async paint(request) {
        const origin = new URL(request.url).origin;
        const context = await browser.newContext({ viewport: { width: request.viewport[0], height: request.viewport[1] },
          deviceScaleFactor: request.scale, reducedMotion: "no-preference", serviceWorkers: "block" });
        try {
          await context.route("**/*", async (route) => {
            const url = new URL(route.request().url());
            if (url.origin !== origin) return route.abort("blockedbyclient");
            if (url.href === request.url) return route.fulfill({ contentType: "text/html", body: request.html });
            const file = request.file(url.pathname);
            if (!file || !statSync(file, { throwIfNoEntry: false })?.isFile()) return route.fulfill({ status: 404, body: "" });
            return route.fulfill({ contentType: TYPES[extname(file).toLowerCase()] ?? "application/octet-stream", body: readFileSync(file) });
          });
          const page = await context.newPage();
          await page.clock.install({ time: 0 });
          await page.clock.pauseAt(1000);
          await page.goto(request.url, { waitUntil: "load" });
          // A page that lays itself out asynchronously sets window.flowReelReady (GH-245 decision 004): the frozen
          // clock moves on 16 ms at a time until it settles, for at most 30 s of real time.
          const waiting = await page.evaluate(() => {
            const w = window as unknown as { flowReelReady?: unknown; flowReelState?: string };
            if (w.flowReelReady === undefined) return false;
            w.flowReelState = "waiting";
            Promise.resolve(w.flowReelReady).then(() => { w.flowReelState = "ready"; },
              (error: unknown) => { w.flowReelState = `failed: ${error instanceof Error ? error.message : String(error)}`; });
            return true;
          });
          for (const until = Date.now() + READY_MS; waiting;) {
            const state = await page.evaluate(() => (window as unknown as { flowReelState: string }).flowReelState);
            if (state === "ready") break;
            if (state.startsWith("failed: ")) throw new Error(`the card page couldn't get ready: ${state.slice(8)}`);
            if (Date.now() > until) throw new Error(`the card page's window.flowReelReady didn't settle in ${READY_MS / 1000} s`);
            await page.clock.runFor(16);
          }
          await page.evaluate(async () => {
            await document.fonts.ready;
            await Promise.all([...document.images].map((image) => image.decode().catch(() => undefined)));
          });
          // Anything that may change the next frame marks the page changed: a DOM change or a frame callback. A canvas,
          // a video, an iframe or an SVG animation can change without either, so such a page is shot on every frame.
          await page.evaluate(() => {
            const w = window as unknown as { flowReelChanged: boolean; flowReelAlways: boolean };
            w.flowReelChanged = true;
            w.flowReelAlways = Boolean(document.querySelector("canvas, video, iframe, animate, animateMotion, animateTransform, set"));
            new MutationObserver(() => { w.flowReelChanged = true; })
              .observe(document, { subtree: true, childList: true, attributes: true, characterData: true });
            const frame = window.requestAnimationFrame.bind(window);
            window.requestAnimationFrame = (callback) => frame((time) => { w.flowReelChanged = true; callback(time); });
            const style = document.createElement("style");
            style.textContent = "*, *::before, *::after { caret-color: transparent !important; }";
            document.head.append(style);
          });
          // An overlay keeps its transparency, as a PNG; a card is a JPEG, several times faster to make and to read.
          const format = request.transparent ? { format: "png" as const } : { format: "jpeg" as const, quality: 95 };
          // The clip's scale is the device scale, or it shoots CSS pixels.
          const cdp = await context.newCDPSession(page);
          if (request.transparent) await cdp.send("Emulation.setDefaultBackgroundColorOverride", { color: { r: 0, g: 0, b: 0, a: 0 } });
          const clip = { x: 0, y: 0, width: request.viewport[0], height: request.viewport[1], scale: request.scale };
          let now = 0;
          const { from = 0 } = request;
          const shown: number[] = [];
          let wasMoving = true;
          for (const [i, t] of request.times.entries()) {
            if (t > now) await page.clock.runFor(t - now);
            now = Math.max(now, t);
            // Each animation's time is how long since it appeared, on the frozen clock.
            const { moving, changed } = await page.evaluate(async (now) => {
              const w = window as unknown as { flowReelChanged: boolean; flowReelAlways: boolean; flowReelDraw?: (ms: number) => unknown };
              // A page that draws itself as a function of time is given each frame's own.
              if (w.flowReelDraw) await w.flowReelDraw(now);
              let moving = false;
              for (const animation of document.getAnimations() as (Animation & { flowReelBorn?: number })[]) {
                animation.flowReelBorn ??= now;
                animation.pause();
                animation.currentTime = now - animation.flowReelBorn;
                const end = animation.effect?.getComputedTiming().endTime;
                if (end === undefined || Number(animation.currentTime) < Number(end)) moving = true;
              }
              const changed = w.flowReelChanged || w.flowReelAlways || !!w.flowReelDraw;
              w.flowReelChanged = false;
              return { moving, changed };
            }, now);
            if (i < from) continue;
            // The frame after an animation stops is shot too, so its last state is drawn.
            if (i === from || changed || moving || wasMoving) {
              writeFileSync(request.frame(i), Buffer.from((await cdp.send("Page.captureScreenshot", { ...format, optimizeForSpeed: true, clip })).data, "base64"));
              shown.push(i);
            } else shown.push(shown.at(-1)!);
            wasMoving = moving;
          }
          return shown;
        } finally {
          await context.close();
        }
      },
      close: () => browser.close(),
    };
  },
};
