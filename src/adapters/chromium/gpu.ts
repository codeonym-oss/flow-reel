// Whether headless Chromium can draw on this computer's GPU. It is asked, not assumed: with no usable GPU, Mesa draws on
// the CPU under a GPU's name (llvmpipe), which is slower than Chromium's own software renderer.
import { type Browser, chromium } from "playwright";

const GPU_ARGS = ["--ignore-gpu-blocklist", "--enable-gpu-rasterization", "--use-gl=angle", "--use-angle=gl-egl"];
const SOFTWARE = /llvmpipe|softpipe|swiftshader|swrast|software|basic render/i;

/** Whether a WebGL renderer's name is a GPU's. */
export const isGpu = (renderer: string | null): renderer is string => !!renderer && !SOFTWARE.test(renderer);

// With a display, EGL goes through X, which has no GPU in a container; without one it opens the GPU itself.
const { DISPLAY: _, ...env } = process.env as Record<string, string>;

export interface Drawing {
  /** The GPU's name, or undefined when Chromium draws on the CPU. */
  gpu?: string;
  /** What launches Chromium that way. */
  env: Record<string, string>;
  args: string[];
  launch(): Promise<Browser>;
}

const launchWith = (args: string[]) => chromium.launch({ headless: true, env, args });

let found: Promise<Drawing> | undefined;

/** How to launch the headless browsers that draw: on the GPU when there is one. Looked for once. */
export const drawing = (): Promise<Drawing> => found ??= (async () => {
  let browser: Browser | undefined;
  try {
    browser = await launchWith(GPU_ARGS);
    const page = await browser.newPage();
    const renderer = await page.evaluate(() => {
      const gl = document.createElement("canvas").getContext("webgl");
      const info = gl?.getExtension("WEBGL_debug_renderer_info");
      return gl && info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : null;
    });
    if (isGpu(renderer)) return { gpu: renderer, env, args: GPU_ARGS, launch: () => launchWith(GPU_ARGS) };
  } catch { /* no GPU: Chromium draws on the CPU */ } finally { await browser?.close().catch(() => {}); }
  return { env, args: [], launch: () => launchWith([]) };
})();
