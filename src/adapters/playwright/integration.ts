// The Playwright integration: loads a script, opens its app in Chromium on the composer's display, and replays the
// script body with a page that animates and logs what it does.
import type { Page } from "playwright";
import type { Integration } from "../../composer/ports.ts";
import type { ScriptContext } from "../../index.ts";
import { launchBrowser } from "./browser.ts";
import { loadScript } from "./load.ts";
import { trackNetwork } from "./network.ts";
import { wrapScript } from "./wrap.ts";

const MARK_ID = "__flow_reel_mark";
const MAX_ELEMENTS = 30;

export const playwright: Integration = {
  name: "playwright",
  async load(scriptPath) {
    const script = await loadScript(scriptPath);
    const { viewport, url, autoZoom, date, music } = script.options;
    return {
      viewport,
      autoZoom,
      ...(music === undefined ? {} : { music: typeof music === "string" ? { file: music, volume: 1 } : { file: music.file, volume: music.volume ?? 1 } }),
      async open() {
        const { context, page } = await launchBrowser(viewport, date);
        try {
          await page.goto(url, { waitUntil: "networkidle" });
          const network = trackNetwork(page);
          await page.mouse.move(viewport[0] / 2, viewport[1] / 2);
          await page.locator("body").boundingBox(); // warms up the round-trip the first step would otherwise pay for
          let looking: () => string | undefined = () => undefined;
          return {
            idle: () => network.idle(),
            async showMarker(rgb) {
              await page.evaluate(([id, colour]) => {
                const mark = document.createElement("div");
                mark.id = id;
                mark.style.cssText = `position:fixed;inset:0;z-index:2147483647;background:rgb(${colour})`;
                document.documentElement.append(mark);
              }, [MARK_ID, rgb.join(",")]);
            },
            async hideMarker() {
              await page.evaluate((id) => document.getElementById(id)?.remove(), MARK_ID);
            },
            async run(stage) {
              const { clock, events, fps, comment, sound, speedUp, skip, card } = stage;
              const { page: wrapped, flash, zoomIn, zoomOut, looking: looked } = wrapScript(page, { clock, events, fps, viewport, stage });
              looking = looked;
              // showFrame was retired in 0.5 (GH-76 decision 004): a script still calling it is told what replaced it.
              const showFrame = () => Promise.reject(new Error("showFrame() was replaced by card.image() in flow-reel 0.5: " +
                'await card.image("diagram.png", { frame: "none", ms: 3000 })'));
              await script.body({ page: wrapped, comment, sound, flash, zoomIn, zoomOut, speedUp, skip, showFrame,
                card: card as ScriptContext["card"], lowerThird: (options) => stage.overlay("lowerThird", {}, options),
                // The `until` element is looked for without being an action: it isn't seen in the reel (GH-224).
                interrupt: ((message: string, options?: { until?: { isVisible(): Promise<boolean> } }) => stage.interrupt(message, options,
                  options?.until && (() => options.until!.isVisible()))) as ScriptContext["interrupt"] });
            },
            async showing() {
              const picture = await page.screenshot({ type: "jpeg", quality: 80, timeout: 10_000 });
              const target = looking();
              // Playwright names a locator by role as getByRole('button', { name: … }).
              const role = target?.match(/getByRole\('([a-z]+)'/)?.[1];
              const elements = role ? await page.getByRole(role as Parameters<Page["getByRole"]>[0]).evaluateAll((found, max) =>
                // A redacted element's words stay out of what a failed run keeps (GH-225).
                found.filter((el) => !el.closest("[data-flow-reel-redact]")).slice(0, max).map((el) => {
                  const { x, y, width, height } = el.getBoundingClientRect();
                  const name = (el.getAttribute("aria-label") ?? (el as HTMLElement).innerText ?? el.textContent ?? "").trim().replace(/\s+/g, " ");
                  return { name: name.slice(0, 80), box: { x: Math.round(x), y: Math.round(y), width: Math.round(width), height: Math.round(height) } };
                }), MAX_ELEMENTS).catch(() => []) : [];
              return { picture, ...(target ? { target } : {}), elements };
            },
            close: () => context.close(),
          };
        } catch (error) {
          await context.close();
          throw error;
        }
      },
    };
  },
};
