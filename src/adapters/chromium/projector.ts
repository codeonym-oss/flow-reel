// Draws the video's frames (src/composer/picture.ts describes them): several headless browsers at once, each drawing a
// run of frames on a canvas and sending them to an encoder of its own. The runs are joined by a stream copy. The page
// turns each picture into the encoder's own pixels (NV12, BT.709), on the GPU when there is one: as JPEGs, frames took
// longer to pack, unpack and convert than to draw.
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createReadStream } from "node:fs";
import { type IncomingMessage, type ServerResponse, createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { availableParallelism } from "node:os";
import { join } from "node:path";
import type { FramePicture } from "../../composer/picture.ts";
import type { ProjectRequest, Projector } from "../../composer/ports.ts";
import { FONTS_DIR } from "../../composer/media/fonts.ts";
import { drawing } from "./gpu.ts";

/** How many browsers draw at once: half the processors, as each has an encoder beside it. */
export const LANES = Math.max(1, Math.min(4, Math.floor(availableParallelism() / 2)));
/** The frames one encoder takes: enough to encode well, few enough that the lanes end together. */
const RUN_FRAMES = 300;

/** A picture to draw, its images by URL, and how many frames in a row it shows for. */
interface Draw extends Omit<FramePicture, "source" | "card" | "overlays"> {
  base: string;
  mix?: { transition: string; k: number; other: string; entering: boolean };
  app: string[];
  screen: string[];
  repeat: number;
}

const FONTS = ["NotoSans-Bold.ttf", "NotoSansSymbols2-Regular.ttf"];

export const chromiumProjector: Projector = {
  async project(request) {
    const { pictures, viewport: [width, height], work } = request;
    const images = new Map<string, string>(FONTS.map((name) => [`/font/${name}`, join(FONTS_DIR, name)]));
    const url = (file: string) => { const at = `/image${file}`; images.set(at, file); return at; };
    const runs: Draw[][] = [];
    for (let from = 0; from < pictures.length; from += RUN_FRAMES) runs.push(drawsOf(pictures.slice(from, from + RUN_FRAMES), request, url));
    const files = runs.map((_, i) => join(work, `run${String(i).padStart(4, "0")}.mp4`));

    const encoders = new Map<number, ReturnType<typeof encoder>>();
    const server = createServer((req, res) => void answer(req, res).catch((error: Error) => { res.statusCode = 500; res.end(error.message); }));
    async function answer(req: IncomingMessage, res: ServerResponse) {
      const at = new URL(req.url!, "http://stage");
      if (req.method === "POST") {
        const chunks: Buffer[] = [];
        for await (const chunk of req) chunks.push(chunk as Buffer);
        await encoders.get(Number(at.searchParams.get("run")))!.write(Buffer.concat(chunks), Number(at.searchParams.get("repeat")));
        return void res.end();
      }
      if (at.pathname === "/") return void res.setHeader("content-type", "text/html").end("<!doctype html>");
      const file = images.get(decodeURIComponent(at.pathname));
      if (!file) return void (res.statusCode = 404, res.end());
      createReadStream(file).on("error", () => res.destroy()).pipe(res);
    }
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    const origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`;

    const { launch } = await drawing();
    let next = 0;
    let failed = false;
    const lane = async () => {
      const browser = await launch();
      try {
        const page = await browser.newPage();
        await page.goto(origin);
        await page.evaluate(openStage, { width, height, sent: sent([width, height]), fonts: FONTS });
        while (next < runs.length && !failed) {
          const run = next++;
          const encode = encoder(files[run], request.fps, request.viewport);
          encoders.set(run, encode);
          try { await page.evaluate(`window.drawRun(${JSON.stringify(runs[run])}, ${run})`); }
          finally { await encode.end(); encoders.delete(run); }
        }
      } catch (error) {
        failed = true;
        throw error;
      } finally { await browser.close(); }
    };
    try {
      const lanes = await Promise.allSettled(Array.from({ length: Math.min(LANES, runs.length) }, lane));
      for (const result of lanes) if (result.status === "rejected") throw result.reason;
    } finally {
      server.closeAllConnections();
      server.close();
    }
    return files;
  },
};

/** A run's pictures with their images' URLs, a picture that stays the same said once. */
function drawsOf(pictures: readonly FramePicture[], { sourceFile, cardFile, overlayFile }: ProjectRequest, url: (file: string) => string): Draw[] {
  const draws: Draw[] = [];
  let last: string | undefined;
  for (const { source, card, overlays = [], ...rest } of pictures) {
    const layer = (name: "app" | "screen") => overlays.filter(([, , at]) => at === name).map(([index, frame]) => url(overlayFile(index, frame)));
    const draw = { ...rest, base: url(card ? cardFile(card.id, card.at) : sourceFile(source!)), app: layer("app"), screen: layer("screen"),
      ...(card?.mix ? { mix: { ...card.mix, other: url(sourceFile(card.mix.other)) } } : {}) };
    const key = JSON.stringify(draw);
    if (key === last) draws.at(-1)!.repeat++;
    else draws.push({ ...draw, repeat: 1 });
    last = key;
  }
  return draws;
}

const even = (n: number) => Math.ceil(n / 2) * 2;
/** The size of the frames the page sends: whole NV12 texels, which the encoder crops to the video's even size. */
const sent = ([width, height]: readonly [number, number]) => [Math.ceil(width / 4) * 4, even(height)] as const;

/** An ffmpeg that encodes the NV12 frames written to it. */
function encoder(file: string, fps: number, viewport: readonly [number, number]) {
  const [width, height] = sent(viewport);
  const colour = ["-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv"];
  const ffmpeg = spawn("ffmpeg", ["-hide_banner", "-v", "error", "-nostdin", "-y", "-f", "rawvideo", "-pix_fmt", "nv12", "-video_size", `${width}x${height}`, ...colour,
    "-framerate", String(fps), "-i", "-", ...(even(viewport[0]) === width ? [] : ["-vf", `crop=${even(viewport[0])}:${height}:0:0`]),
    "-c:v", "libx264", "-pix_fmt", "yuv420p", "-threads", "2", "-preset", "veryfast", "-crf", "18", ...colour, "-video_track_timescale", String(fps * 512), file], { stdio: ["pipe", "ignore", "pipe"] });
  let log = "";
  ffmpeg.stderr.on("data", (chunk: Buffer) => { log = (log + chunk.toString()).slice(-4000); });
  ffmpeg.stdin.on("error", () => {}); // said by its exit
  const exited = once(ffmpeg, "close") as Promise<[number | null]>;
  exited.catch(() => {});
  return {
    async write(frame: Buffer, repeat: number) {
      for (let i = 0; i < repeat; i++) {
        if (!ffmpeg.stdin.write(frame)) await Promise.race([once(ffmpeg.stdin, "drain"), exited]);
      }
    },
    async end() {
      ffmpeg.stdin.end();
      const [code] = await exited;
      if (code !== 0) throw new Error(`encoding the picture failed (${code}): ${log}`);
    },
  };
}

/** Runs in the page: sets up its canvas and `window.drawRun`. */
async function openStage({ width, height, sent: [fullWidth, fullHeight], fonts }: { width: number; height: number; sent: readonly [number, number]; fonts: string[] }): Promise<void> {
  await Promise.all(fonts.map(async (name, i) => { document.fonts.add(await new FontFace(`badge${i}`, `url(/font/${name})`).load()); }));
  const canvas = new OffscreenCanvas(fullWidth, fullHeight);
  const ctx = canvas.getContext("2d", { alpha: false })!;
  ctx.imageSmoothingQuality = "high";
  // The last images used: a still picture under a moving camera is decoded once.
  const kept = new Map<string, Promise<ImageBitmap>>();
  const image = (url: string) => {
    const found = kept.get(url) ?? fetch(encodeURI(url)).then((r) => {
      if (!r.ok) throw new Error(`${url}: ${r.status}`);
      return r.blob();
    }).then((blob) => createImageBitmap(blob));
    kept.delete(url);
    kept.set(url, found);
    for (const [old, bitmap] of kept) {
      if (kept.size <= 12) break;
      kept.delete(old);
      void bitmap.then((b) => b.close());
    }
    return found;
  };
  const ease = (k: number) => k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2;
  const whole = (bitmap: ImageBitmap) => ctx.drawImage(bitmap, 0, 0, width, height);

  /** `to` coming in over `from`, `k` of the way. */
  function mix(transition: string, from: ImageBitmap, to: ImageBitmap, k: number) {
    const e = ease(k);
    const fadeIn = (opacity: number) => { ctx.globalAlpha = opacity; whole(to); ctx.globalAlpha = 1; };
    ctx.save();
    switch (transition) {
      case "slide":
        ctx.drawImage(from, -e * width, 0, width, height);
        ctx.drawImage(to, (1 - e) * width, 0, width, height);
        break;
      case "wipe":
        whole(from);
        ctx.beginPath(); ctx.rect((1 - e) * width, 0, e * width, height); ctx.clip();
        whole(to);
        break;
      case "zoom": {
        const s = 1 + e;
        ctx.drawImage(from, (width - width * s) / 2, (height - height * s) / 2, width * s, height * s);
        fadeIn(e);
        break;
      }
      case "blur":
        ctx.filter = `blur(${(Math.sin(Math.PI * k) * width / 60).toFixed(1)}px)`;
        whole(from);
        fadeIn(e);
        break;
      default:
        whole(from);
        fadeIn(k);
    }
    ctx.restore();
  }
  /** A circle of `inside` over `outside`, `open` of the way to filling the screen. */
  function iris(outside: ImageBitmap, inside: ImageBitmap, open: number) {
    whole(outside);
    ctx.save();
    ctx.beginPath(); ctx.arc(width / 2, height / 2, open * Math.hypot(width, height) / 2, 0, 2 * Math.PI); ctx.clip();
    whole(inside);
    ctx.restore();
  }

  const POINTER = [[1, 1], [1, 22], [7, 17], [11, 25], [15, 23], [11, 15], [20, 15]];
  function pointer(x: number, y: number) {
    ctx.beginPath();
    for (const [px, py] of POINTER) ctx.lineTo(x - 1 + px, y - 1 + py);
    ctx.closePath();
    ctx.lineJoin = "round";
    ctx.lineWidth = 3;
    ctx.strokeStyle = "rgb(25,25,25)";
    ctx.stroke();
    ctx.fillStyle = "#fff";
    ctx.fill();
  }

  // The speed-up badge (GH-61 decision 006): "▶▶ ×N", 4 % of the height, 3 % from the top-right corner.
  function badge(factor: number, opacity: number) {
    const size = Math.max(8, Math.round(height * 0.04)), pad = size * 0.45, gap = size * 0.25, margin = Math.round(height * 0.03);
    const words = [["badge1", "▶▶"], ["badge0", `×${factor}`]].map(([font, text]) => {
      ctx.font = `${size}px ${font}`;
      return { font: ctx.font, text, width: ctx.measureText(text).width };
    });
    const w = 2 * pad + gap + words[0].width + words[1].width, h = size * 1.5;
    ctx.save();
    ctx.globalAlpha = opacity;
    ctx.fillStyle = "rgba(16,16,16,.65)";
    ctx.beginPath(); ctx.roundRect(width - margin - w, margin, w, h, h * 0.3); ctx.fill();
    ctx.fillStyle = "#fff";
    let x = width - margin - w + pad;
    for (const { font, text, width: advance } of words) {
      ctx.font = font;
      const box = ctx.measureText(text);
      ctx.fillText(text, x, margin + h / 2 + (box.actualBoundingBoxAscent - box.actualBoundingBoxDescent) / 2);
      x += advance + gap;
    }
    ctx.restore();
  }

  async function draw(d: Draw) {
    const [base, other, ...layers] = await Promise.all([image(d.base), d.mix && image(d.mix.other), ...[...d.app, ...d.screen].map(image)]);
    const [left, top, share] = d.crop;
    // A cropped layer moves with the camera: its own pixels under the crop fill the screen.
    const cropped = (bitmap: ImageBitmap) =>
      ctx.drawImage(bitmap, left * bitmap.width, top * bitmap.height, share * bitmap.width, share * bitmap.height, 0, 0, width, height);
    if (d.mix && other) {
      const { transition, k, entering } = d.mix;
      if (transition === "iris") { if (entering) iris(other, base, ease(k)); else iris(other, base, 1 - ease(k)); }
      else if (entering) mix(transition, other, base, k);
      else mix(transition, base, other, k);
    } else cropped(base);
    d.app.forEach((_, i) => cropped(layers[i]!));
    d.screen.forEach((_, i) => whole(layers[d.app.length + i]!));
    for (const { x, y, radius, opacity } of d.ripples ?? []) {
      ctx.strokeStyle = `rgba(40,140,255,${opacity})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(x, y, radius, 0, 2 * Math.PI); ctx.stroke();
    }
    if (d.cursor) pointer(...d.cursor);
    if (d.flash) {
      ctx.globalAlpha = d.flash[1];
      ctx.fillStyle = d.flash[0];
      ctx.fillRect(0, 0, width, height);
      ctx.globalAlpha = 1;
    }
    if (d.badge) badge(...d.badge);
  }

  // The canvas as NV12: four bytes to a texel, the luma's rows and then the chroma's.
  const out = new OffscreenCanvas(fullWidth / 4, fullHeight * 3 / 2);
  const gl = out.getContext("webgl2", { antialias: false, alpha: true, premultipliedAlpha: false })!;
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, `#version 300 es
    void main() { gl_Position = vec4(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1., 0, 1); }`], [gl.FRAGMENT_SHADER, `#version 300 es
    precision highp float; uniform sampler2D picture; uniform ivec2 size; out vec4 bytes;
    const vec3 L = vec3(.2126, .7152, .0722);
    float luma(int x, int y) { return (16. + 219. * dot(L, texelFetch(picture, ivec2(x, y), 0).rgb)) / 255.; }
    vec2 chroma(int x, int y) {
      vec3 c = texture(picture, (vec2(x, y) * 2. + 1.) / vec2(size)).rgb;
      return (128. + 224. * vec2((c.b - dot(L, c)) / 1.8556, (c.r - dot(L, c)) / 1.5748)) / 255.;
    }
    void main() {
      ivec2 at = ivec2(gl_FragCoord.xy);
      if (at.y < size.y) bytes = vec4(luma(at.x * 4, at.y), luma(at.x * 4 + 1, at.y), luma(at.x * 4 + 2, at.y), luma(at.x * 4 + 3, at.y));
      else bytes = vec4(chroma(at.x * 2, at.y - size.y), chroma(at.x * 2 + 1, at.y - size.y));
    }`]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(`the stage's shader: ${gl.getShaderInfoLog(shader)}`);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  gl.useProgram(program);
  gl.uniform2i(gl.getUniformLocation(program, "size"), fullWidth, fullHeight);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
  for (const filter of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, filter, gl.LINEAR);
  const packed = () => {
    const bytes = new Uint8Array(fullWidth * fullHeight * 3 / 2);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.readPixels(0, 0, out.width, out.height, gl.RGBA, gl.UNSIGNED_BYTE, bytes);
    if (gl.isContextLost()) throw new Error("the GPU stopped drawing");
    return bytes;
  };

  (window as unknown as { drawRun: unknown }).drawRun = async (draws: Draw[], run: number) => {
    let arrived: Promise<unknown> = Promise.resolve();
    for (const [i, d] of draws.entries()) {
      // The next picture's images load while this one is drawn.
      const after = draws[i + 1];
      if (after) for (const url of [after.base, ...after.app, ...after.screen]) image(url).catch(() => {});
      await draw(d);
      // A blob: Chromium sends one several times faster than the bytes themselves.
      const body = new Blob([packed()]);
      await arrived;
      arrived = fetch(`/frame?run=${run}&repeat=${d.repeat}`, { method: "POST", body }).then(async (r) => { if (!r.ok) throw new Error(await r.text()); });
    }
    await arrived;
  };
}
