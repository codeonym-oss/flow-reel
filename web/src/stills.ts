// A reel's still: one frame grabbed from its video in the browser, the one with the most to see of a few moments, kept in
// the browser's cache until the reel is made again. Two videos load at a time, so a page of reels stays quick.
const MOMENTS = [0.4, 0.62, 0.22, 0.8];
const WIDTH = 640;
const AT_ONCE = 2;
const CACHE = "flow-reel-stills";
/** A frame whose brightness varies this much shows something: later moments aren't tried. */
const ENOUGH = 38;

const known = new Map<string, Promise<string | undefined>>();
const waiting: (() => void)[] = [];
let busy = 0;

async function turn<T>(work: () => Promise<T>): Promise<T> {
  if (busy >= AT_ONCE) await new Promise<void>((go) => waiting.push(go));
  busy++;
  try { return await work(); } finally { busy--; waiting.shift()?.(); }
}

/** How much a frame shows: the spread of its pixels' brightness. */
export function spread(pixels: ArrayLike<number>): number {
  let [sum, squares, n] = [0, 0, 0];
  for (let i = 0; i < pixels.length; i += 4) { const v = (pixels[i]! * 3 + pixels[i + 1]! * 6 + pixels[i + 2]!) / 10; sum += v; squares += v * v; n++; }
  return n ? Math.sqrt(Math.max(0, squares / n - (sum / n) ** 2)) : 0;
}

const heard = (video: HTMLVideoElement, event: string) => new Promise<void>((done, failed) => {
  const timer = setTimeout(() => failed(new Error("the video took too long")), 15_000);
  video.addEventListener(event, () => { clearTimeout(timer); done(); }, { once: true });
  video.addEventListener("error", () => { clearTimeout(timer); failed(new Error("the video doesn't load")); }, { once: true });
});

async function grab(src: string, ms: number): Promise<Blob | undefined> {
  const video = Object.assign(document.createElement("video"), { muted: true, preload: "auto", src });
  try {
    await heard(video, "loadeddata");
    const small = Object.assign(document.createElement("canvas"), { width: 64, height: 36 });
    const look = small.getContext("2d", { willReadFrequently: true })!;
    const canvas = Object.assign(document.createElement("canvas"), { width: WIDTH, height: Math.round(WIDTH * video.videoHeight / video.videoWidth) });
    let best = -1;
    for (const share of MOMENTS) {
      const there = heard(video, "seeked");
      video.currentTime = share * ms / 1000;
      await there;
      look.drawImage(video, 0, 0, 64, 36);
      const shows = spread(look.getImageData(0, 0, 64, 36).data);
      if (shows > best) { best = shows; canvas.getContext("2d")!.drawImage(video, 0, 0, canvas.width, canvas.height); }
      if (best >= ENOUGH) break;
    }
    return await new Promise<Blob | undefined>((done) => canvas.toBlob((blob) => done(blob ?? undefined), "image/webp", 0.85));
  } finally { video.removeAttribute("src"); video.load(); }
}

/** The still's address; `version` changes when the reel is made again. */
export function stillOf(src: string, version: string, ms: number): Promise<string | undefined> {
  const key = `${src}&still=${encodeURIComponent(version)}`;
  let still = known.get(key);
  if (!still) {
    still = (async () => {
      // No cache in this browser: the still is grabbed for this page only.
      const cache = await caches.open(CACHE).catch(() => undefined);
      const kept = await cache?.match(key);
      if (kept) return URL.createObjectURL(await kept.blob());
      const blob = await turn(() => grab(src, ms));
      if (!blob) return undefined;
      if (cache) {
        for (const old of await cache.keys()) if (new URL(old.url).search.startsWith(`${new URL(src, location.href).search}&still=`)) await cache.delete(old);
        await cache.put(key, new Response(blob)).catch(() => {});
      }
      return URL.createObjectURL(blob);
    })().catch(() => { known.delete(key); return undefined; });
    known.set(key, still);
  }
  return still;
}
