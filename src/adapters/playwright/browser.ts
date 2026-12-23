// Chromium, with the variance story decision 009 asks to remove taken out: fixed viewport and device scale, a seeded
// Math.random. The app's animations play, as its users see them. The page's clock is the computer's, or
// starts at the script's `date` (GH-220).
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type BrowserContext, type Page, chromium } from "playwright";
import { SCALE } from "../../composer/capture.ts";
import { drawing } from "../chromium/gpu.ts";

const SEED = 0;

/** A fresh profile with password saving off: Chromium's "Save password?" bubble would stay on screen after a sign-in. */
export function newProfile(): string {
  const dir = mkdtempSync(join(tmpdir(), "flow-reel-profile-"));
  mkdirSync(join(dir, "Default"));
  const preferences = { credentials_enable_service: false, profile: { password_manager_enabled: false } };
  writeFileSync(join(dir, "Default", "Preferences"), JSON.stringify(preferences));
  return dir;
}

/** The script's browser: headless, so that it can draw on the GPU, at device scale `SCALE`. */
export async function launchBrowser(viewport: [number, number], date?: string): Promise<{ context: BrowserContext; page: Page }> {
  const [width, height] = viewport;
  const { env, args } = await drawing();
  const context = await chromium.launchPersistentContext(newProfile(), {
    headless: true,
    env,
    ignoreDefaultArgs: ["--enable-automation", "--hide-scrollbars"],
    viewport: { width, height },
    deviceScaleFactor: SCALE,
    args: [
      ...args, "--no-first-run", "--no-default-browser-check", "--disable-features=Translate",
      ...(process.env.FLOW_REEL_HOST_MAP === "1" ? ["--host-resolver-rules=MAP localhost host.docker.internal"] : []),
    ],
  });
  await context.addInitScript((seed: number) => {
    // mulberry32: the same sequence on every run.
    let a = seed >>> 0;
    Math.random = () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }, SEED);
  const page = context.pages()[0] ?? (await context.newPage());
  if (date !== undefined) await page.clock.install({ time: new Date(date) });
  return { context, page };
}
