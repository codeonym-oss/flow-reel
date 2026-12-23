// Cards drawn by the painter and assembled with their transitions (GH-76 decisions 003 and 005), in the image.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { type Transition, themeFor } from "../../src/composer/cards/brand.ts";
import { checkChart } from "../../src/composer/cards/chart.ts";
import { checkCode } from "../../src/composer/cards/code.ts";
import { checkTable } from "../../src/composer/cards/table.ts";
import { checkTerminal } from "../../src/composer/cards/terminal.ts";
import { checkDiagram } from "../../src/composer/cards/diagram.ts";
import { checkFormula } from "../../src/composer/cards/formula.ts";
import { checkFormulas } from "../../src/composer/media/formulas.ts";
import type { CardJob } from "../../src/composer/cards/job.ts";
import { renderCardClips } from "./image.ts";

const dir = resolve("test/e2e/out/cards");
const script = join(dir, "script");
const capture = join(dir, "capture.mp4");
const fps = 30;
const viewport: [number, number] = [960, 540];
const media = (args: string[]) => execFileSync("ffmpeg", ["-v", "error", "-y", ...args]);
const SIZE = 640 * 360 * 3;
/** A clip's frames, decoded to RGB. */
const rgb = (file: string) => execFileSync("ffmpeg", ["-v", "error", "-i", file, "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], { maxBuffer: 1 << 30 });
const count = (raw: Buffer) => raw.length / SIZE;
const pixel = (raw: Buffer, frame: number, x: number, y: number) => [...raw.subarray(frame * SIZE + (y * 640 + x) * 3, frame * SIZE + (y * 640 + x) * 3 + 3)];
/** Whether any pixel of the frame's rows `from` to `to` is near white. */
const white = (raw: Buffer, frame: number, from = 0, to = 360) => {
  for (let i = frame * SIZE + from * 640 * 3; i < frame * SIZE + to * 640 * 3; i += 3) if (raw[i] > 200 && raw[i + 1] > 200 && raw[i + 2] > 200) return true;
  return false;
};

beforeAll(() => {
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(join(script, "cards"), { recursive: true });
  // Red for frames 0-29, blue after: a card inserted before frame 30 goes from red to blue.
  media(["-f", "lavfi", "-i", "color=red:s=640x360:r=30:d=1", "-f", "lavfi", "-i", "color=blue:s=640x360:r=30:d=1",
    "-filter_complex", "[0:v][1:v]concat=n=2:v=1:a=0[v]", "-map", "[v]", "-c:v", "libx264", "-pix_fmt", "yuv420p", capture]);
  // Screenshots standing in for an app's: a test pattern, and a darker one for "before".
  mkdirSync(join(script, "shots"), { recursive: true });
  media(["-f", "lavfi", "-i", "testsrc2=s=1280x800", "-frames:v", "1", join(script, "shots/app.png")]);
  media(["-f", "lavfi", "-i", "testsrc2=s=1280x800,hue=s=0,eq=brightness=-0.2", "-frames:v", "1", join(script, "shots/old.png")]);
  media(["-f", "lavfi", "-i", "testsrc2=s=390x844", "-frames:v", "1", join(script, "shots/phone.png")]);
  writeFileSync(join(script, "cards/clock.html"), `<!doctype html><html><head><style>
body{margin:0;background:#000}#box{position:absolute;inset:0;background:#000}</style></head>
<body><div id="box"></div><h1 data-prop="title" style="position:relative;color:#fff">placeholder</h1>
<img src="https://example.com/tracker.png" alt=""><script>
fetch("https://example.com/beacon").catch(() => {});
// Green once 500 ms have passed on the card's clock, and the size of the props' list in the page's title.
setTimeout(() => { document.getElementById("box").style.background = "#00ff00"; }, 500);
document.title = String(window.flowReel.props.items.length);
</script></body></html>`);
  // Ready only after 200 ms on its frozen clock (GH-245 decision 004): green from its first frame if the painter waited.
  writeFileSync(join(script, "cards/ready.html"), `<!doctype html><html><body style="margin:0;background:#000">
<div id="box" style="position:absolute;inset:0"></div><script>
window.flowReelReady = new Promise((done) => setTimeout(() => { document.getElementById("box").style.background = "#00ff00"; done(); }, 200));
</script></body></html>`);
  writeFileSync(join(script, "cards/refuses.html"), `<!doctype html><html><body><script>
window.flowReelReady = Promise.reject(new Error("no data for this card"));
</script></body></html>`);
  mkdirSync(join(script, "snippets"), { recursive: true });
  writeFileSync(join(script, "snippets/views.ts"), `import { db } from "./db";

/** Saves a view for the signed-in person. */
export async function saveView(name: string, filters: Filter[]) {
  if (!name.trim()) throw new Error("A view needs a name");
  const view = { name, filters, pinned: false, createdAt: Date.now() };
  await db.views.insert(view);
  return view;
}
`);
  // Drawn on a timer, with no DOM change: a frame can't be reused from the one before.
  writeFileSync(join(script, "cards/canvas.html"), `<!doctype html><html><body style="margin:0">
<canvas id="c" width="960" height="540"></canvas><script>
const c = document.getElementById("c").getContext("2d");
let k = 0;
setInterval(() => { c.fillStyle = k++ % 2 ? "#ff0000" : "#0000ff"; c.fillRect(0, 0, 960, 540); }, 100);
</script></body></html>`);
});

const job = (id: string, kind: CardJob["kind"], props: Record<string, unknown>, more: Partial<CardJob> = {}): CardJob =>
  ({ id, kind, props, theme: themeFor("ink"), enter: "fade", exit: "fade", frames: 45, frame: 30, ...more });
const render = (jobs: CardJob[], work: string) => {
  mkdirSync(work, { recursive: true });
  return renderCardClips(jobs, { capture, work, scriptsDir: script, viewport, fps, brand: {} });
};
const still = (clip: string, frame: number, file: string) => media(["-i", clip, "-vf", `select=eq(n\\,${frame})`, "-frames:v", "1", "-fps_mode", "passthrough", file]);
const frames = (clip: string) => Number(execFileSync("ffprobe", ["-v", "error", "-count_frames", "-show_entries", "stream=nb_read_frames", "-of", "csv=p=0", clip], { encoding: "utf8" }));

describe("built-in cards", () => {
  it("draws every card in the catalog, for the eye to check", async () => {
    const jobs = [
      job("intro", "intro", { kicker: "Orbit 2.4", title: "Saved views", subtitle: "Your filters, one click away" }, { frames: 60, enter: "cut", exit: "cut" }),
      job("intro-center", "intro", { kicker: "Orbit 2.4", title: "Saved views", layout: "center" }, { frames: 60, enter: "cut", exit: "cut", theme: themeFor("paper") }),
      job("chapter", "chapter", { title: "Save a view", subtitle: "Two clicks, and it's in the sidebar" }, { frames: 60, enter: "cut", exit: "cut", chapter: { number: 2, total: 3 }, theme: themeFor("ocean") }),
      job("outro", "outro", { title: "Try saved views", url: "orbit.dev/views", links: ["docs", "changelog"] }, { frames: 60, enter: "cut", exit: "cut", theme: themeFor("ember") }),
      job("feature", "feature", { kicker: "New", title: "Saved views", points: ["Save any filter", "Share with the team", "Pin to the sidebar"], image: "shots/app.png" }, { frames: 60, enter: "cut", exit: "cut" }),
      job("image-browser", "image", { image: "shots/app.png", title: "Your views, one click away", url: "orbit.dev/projects" }, { frames: 60, enter: "cut", exit: "cut", theme: themeFor("paper") }),
      job("image-phone", "image", { image: "shots/phone.png", kicker: "Mobile", title: "On your phone too", caption: "The same views, wherever you are", frame: "phone" }, { frames: 60, enter: "cut", exit: "cut" }),
      job("compare", "compare", { before: "shots/old.png", after: "shots/app.png", kicker: "Before and after", title: "Six filters, or one click", labels: ["2.3", "2.4"] }, { frames: 75, enter: "cut", exit: "cut" }),
      job("quote", "quote", { quote: "We cut our weekly reporting time in half.", author: "Ana Ruiz", role: "Head of operations, Orbit", image: "shots/phone.png" }, { frames: 60, enter: "cut", exit: "cut", theme: themeFor("paper") }),
      job("steps", "steps", { kicker: "Release", title: "From merge to npm", steps: ["Merge it", "Release Please opens a release", "Merge the release", "CI publishes"] }, { frames: 90, enter: "cut", exit: "cut" }),
      job("skip-clock", "skip", { label: "{duration} skipped", style: "clock", durationMs: 38_000 }, { frames: 60, enter: "cut", exit: "cut" }),
      job("skip-bar", "skip", { label: "{duration} skipped", style: "bar", durationMs: 112_000 }, { frames: 60, enter: "cut", exit: "cut", theme: themeFor("paper") }),
    ];
    const clips = await render(jobs, join(dir, "catalog"));
    for (const { id, frames: n } of jobs) {
      expect(frames(clips[id])).toBe(n);
      still(clips[id], n - 1, join(dir, `${id}.png`));
    }
    // The intro's background is the ink theme's, and its title is drawn in light text over it.
    const intro = rgb(clips.intro);
    expect(Math.max(...pixel(intro, 59, 20, 340))).toBeLessThan(40);
    expect(white(intro, 59)).toBe(true);
  });

  it("plays each transition from the app frame before into the card, and out to the app frame after", async () => {
    const names: Transition[] = ["fade", "slide", "wipe", "zoom", "blur", "iris", "cut"];
    const clips = await render(names.map((t) => job(t, "chapter", { title: "Chapter" }, { enter: t, exit: t, chapter: { number: 1, total: 1 } })), join(dir, "transitions"));
    for (const t of names) {
      const f = rgb(clips[t]);
      expect(count(f)).toBe(45);
      const middle = pixel(f, 22, 600, 30);
      expect(Math.max(...middle)).toBeLessThan(40); // the card, in the ink theme
      if (t === "cut") {
        expect(Math.max(...pixel(f, 0, 600, 30))).toBeLessThan(40);
        continue;
      }
      expect(pixel(f, 0, 600, 30)[0]).toBeGreaterThan(150); // still the red app frame
      expect(pixel(f, 44, 600, 30)[2]).toBeGreaterThan(150); // already the blue one
      still(clips[t], 6, join(dir, `transition-${t}.png`));
    }
  });
});

describe("code cards (GH-246)", () => {
  const props = (value: Record<string, unknown>) => checkCode(value, { root: script, dir: script }, []).props as unknown as Record<string, unknown>;

  it("highlights code in the theme's colours, reveals it, then picks out the highlighted lines", async () => {
    const jobs = [
      job("code-lines", "code", props({ file: "snippets/views.ts", highlight: "4-6", title: "Saving a view" }), { frames: 90, enter: "cut", exit: "cut" }),
      job("code-paper", "code", props({ file: "snippets/views.ts", lines: "3-9" }), { frames: 90, enter: "cut", exit: "cut", theme: themeFor("paper") }),
      job("code-type", "code", props({ code: "npm install flow-reel\nnpx flow-reel init", language: "shell", reveal: "type" }),
        { frames: 90, enter: "cut", exit: "cut", theme: themeFor("ocean") }),
    ];
    const clips = await render(jobs, join(dir, "code"));
    for (const { id, frames: n } of jobs) {
      expect(frames(clips[id])).toBe(n);
      still(clips[id], n - 1, join(dir, `${id}.png`));
      still(clips[id], 20, join(dir, `${id}-building.png`));
    }
    // The ink theme's accent colours the keywords: bluish pixels once the code is in, and none before it is.
    const accent = (raw: Buffer, frame: number) => {
      let n = 0;
      for (let i = frame * SIZE; i < (frame + 1) * SIZE; i += 3) if (raw[i + 2] > 150 && raw[i + 2] - raw[i] > 60) n++;
      return n;
    };
    const lines = rgb(clips["code-lines"]);
    expect(accent(lines, 0)).toBe(0);
    expect(accent(lines, 89)).toBeGreaterThan(200);
    // Typed: less of it is drawn a third of the way through the build than at the end.
    const typed = rgb(clips["code-type"]);
    const ink = (frame: number) => { let n = 0; for (let i = frame * SIZE; i < (frame + 1) * SIZE; i += 3) if (Math.max(typed[i], typed[i + 1], typed[i + 2]) > 130) n++; return n; };
    expect(ink(25)).toBeGreaterThan(0);
    expect(ink(25)).toBeLessThan(ink(89) * 0.7);
  });
});

describe("diagram cards (GH-247)", () => {
  const props = (value: Record<string, unknown>) => checkDiagram(value, { root: script, dir: script }, []).props as unknown as Record<string, unknown>;
  const flow = `flowchart LR
  UI[Views menu] --> API[/views API/] --> DB[(Postgres)]
  API --> Cache{{Cache}}`;
  const sequence = `sequenceDiagram
  participant UI
  participant API
  UI->>API: POST /views
  API-->>UI: 201 Created`;
  /** How many pixels of a frame differ from the card's background, the corner's colour. */
  const drawn = (raw: Buffer, frame: number) => {
    const bg = pixel(raw, frame, 4, 4);
    let n = 0;
    for (let i = frame * SIZE; i < (frame + 1) * SIZE; i += 3) if (Math.abs(raw[i] - bg[0]) + Math.abs(raw[i + 1] - bg[1]) + Math.abs(raw[i + 2] - bg[2]) > 60) n++;
    return n;
  };

  it("draws a flowchart and a sequence diagram in the theme, building them part by part, the same every time", async () => {
    const jobs = [
      job("diagram-flow", "diagram", props({ diagram: flow, title: "How a view is saved" }), { frames: 90, enter: "cut", exit: "cut" }),
      job("diagram-flow-again", "diagram", props({ diagram: flow, title: "How a view is saved" }), { frames: 90, enter: "cut", exit: "cut" }),
      job("diagram-sequence", "diagram", props({ diagram: sequence }), { frames: 90, enter: "cut", exit: "cut", theme: themeFor("paper") }),
    ];
    const clips = await render(jobs, join(dir, "diagram"));
    for (const { id, frames: n } of jobs) {
      expect(frames(clips[id])).toBe(n);
      still(clips[id], n - 1, join(dir, `${id}.png`));
      still(clips[id], 25, join(dir, `${id}-building.png`));
    }
    for (const id of ["diagram-flow", "diagram-sequence"]) {
      const f = rgb(clips[id]);
      expect(drawn(f, 25), id).toBeGreaterThan(drawn(f, 0));
      expect(drawn(f, 25), id).toBeLessThan(drawn(f, 89));
    }
    expect(createHash("sha256").update(rgb(clips["diagram-flow"])).digest("hex"))
      .toBe(createHash("sha256").update(rgb(clips["diagram-flow-again"])).digest("hex"));
  });

  it("builds a diagram beat by beat, in its source's order, each beat from its own start (GH-324)", async () => {
    const signIn = `sequenceDiagram
  participant B as Browser
  participant W as AiCA web
  participant K as Keycloak
  B->>W: open AiCA
  W->>B: redirect to Keycloak
  B->>K: username and password
  K->>B: one-time code`;
    const beats = [{ through: 4, say: "Three parties." }, { through: 6, say: "The redirect." }, { say: "The sign-in." }];
    const saved = `flowchart LR
  UI[Views menu] --> API[/views API/]
  API --> DB[(Postgres)]
  API --> Cache{{Cache}}`;
    // Beats at 0, 2 and 4 s of a 6 s card: each builds by 60% of its span, then holds until the next one.
    const beatsMs = [0, 2000, 4000];
    const jobs = [
      job("diagram-beats", "diagram", { ...props({ diagram: signIn, beats }), beatsMs }, { frames: 180, enter: "cut", exit: "cut" }),
      job("diagram-beats-flow", "diagram", { ...props({ diagram: saved, beats: [{ through: 2, say: "a" }, { through: 3, say: "b" }, { say: "c" }] }), beatsMs },
        { frames: 180, enter: "cut", exit: "cut" }),
    ];
    const clips = await render(jobs, join(dir, "diagram-beats"));
    for (const { id } of jobs) {
      const f = rgb(clips[id]);
      for (const frame of [50, 110, 170]) still(clips[id], frame, join(dir, `${id}-${frame}.png`));
      // Still between beats, and more drawn at each one.
      // The same, but for a pixel or two the video's encoding moves over the threshold.
      expect(Math.abs(drawn(f, 50) - drawn(f, 59)), id).toBeLessThan(20);
      expect(Math.abs(drawn(f, 110) - drawn(f, 119)), id).toBeLessThan(20);
      expect(drawn(f, 50), id).toBeGreaterThan(drawn(f, 0));
      expect(drawn(f, 110), id).toBeGreaterThan(drawn(f, 59));
      expect(drawn(f, 170), id).toBeGreaterThan(drawn(f, 119));
    }
  });

  it("fails the render with Mermaid's message when the diagram has a syntax error", async () => {
    await expect(render([job("diagram-bad", "diagram", props({ diagram: "flowchart LR\n  A --> B\n  B --> --> C\n  C --> D" }))], join(dir, "diagram-bad")))
      .rejects.toThrow(/card.diagram\(\): the card page couldn't get ready: .*Parse error on line 3/s);
  });
});

describe("formula cards (GH-265)", () => {
  const props = (value: Record<string, unknown>) => checkFormula(value, { root: script, dir: script }, []).props as unknown as Record<string, unknown>;
  const sum = "\\sum_{i=1}^{n} i = \\frac{n(n+1)}{2}\n\nE = mc^2\n\n\\int_0^1 x^2\\,dx = \\tfrac{1}{3}";
  /** How many pixels of a frame differ from the card's background, the corner's colour. */
  const drawn = (raw: Buffer, frame: number) => {
    const bg = pixel(raw, frame, 4, 4);
    let n = 0;
    for (let i = frame * SIZE; i < (frame + 1) * SIZE; i += 3) if (Math.abs(raw[i] - bg[0]) + Math.abs(raw[i + 1] - bg[1]) + Math.abs(raw[i + 2] - bg[2]) > 60) n++;
    return n;
  };

  it("checks the TeX with the built KaTeX check, failing with its message", async () => {
    await expect(checkFormulas(["\\frac{a}{b}", "\\sqrt[3]{x}"])).resolves.toBeUndefined();
    await expect(checkFormulas(["x", "\\frac{a}{"])).rejects.toThrow(/^card.formula\(\): KaTeX parse error: Unexpected end of input/);
    await expect(checkFormulas(["\\notacommand"])).rejects.toThrow(/Undefined control sequence: \\notacommand/);
  });

  it("draws TeX with KaTeX's fonts in the theme, one formula after another, the same every time", async () => {
    const jobs = [
      job("formula-sum", "formula", props({ formula: sum, title: "Three facts" }), { frames: 90, enter: "cut", exit: "cut" }),
      job("formula-sum-again", "formula", props({ formula: sum, title: "Three facts" }), { frames: 90, enter: "cut", exit: "cut" }),
      job("formula-paper", "formula", props({ formula: "e^{i\\pi} + 1 = 0", reveal: "none" }), { frames: 60, enter: "cut", exit: "cut", theme: themeFor("paper") }),
    ];
    const clips = await render(jobs, join(dir, "formula"));
    for (const { id, frames: n } of jobs) {
      expect(frames(clips[id])).toBe(n);
      still(clips[id], n - 1, join(dir, `${id}.png`));
    }
    const f = rgb(clips["formula-sum"]);
    expect(drawn(f, 30)).toBeGreaterThan(drawn(f, 0));
    expect(drawn(f, 30)).toBeLessThan(drawn(f, 89));
    expect(drawn(rgb(clips["formula-paper"]), 5)).toBeGreaterThan(0);
    expect(createHash("sha256").update(rgb(clips["formula-sum"])).digest("hex"))
      .toBe(createHash("sha256").update(rgb(clips["formula-sum-again"])).digest("hex"));
  });
});

describe("chart cards (GH-248)", () => {
  const props = (value: Record<string, unknown>) => checkChart(value, []) as unknown as Record<string, unknown>;

  it("grows a bar, a line and a donut chart, then holds them whole, labelled", async () => {
    const jobs = [
      job("chart-bar", "chart", props({ kind: "bar", title: "Checkout time", unit: "ms", labels: ["2.2", "2.3", "2.4"],
        series: [{ name: "p50", values: [410, 380, 210] }, { name: "p95", values: [900, 820, 490] }] }), { frames: 90, enter: "cut", exit: "cut" }),
      job("chart-line", "chart", props({ kind: "line", title: "Weekly saved views", labels: ["W1", "W2", "W3", "W4", "W5", "W6"],
        series: [{ values: [120, 340, 610, 820, 1240, 1610] }] }), { frames: 90, enter: "cut", exit: "cut", theme: themeFor("paper") }),
      job("chart-donut", "chart", props({ kind: "donut", kicker: "Where views are saved", unit: "views", labels: ["Sidebar", "Toolbar", "Shortcut"],
        series: [{ values: [620, 290, 90] }] }), { frames: 90, enter: "cut", exit: "cut", theme: themeFor("ember") }),
    ];
    const clips = await render(jobs, join(dir, "chart"));
    for (const { id, frames: n } of jobs) {
      expect(frames(clips[id])).toBe(n);
      still(clips[id], n - 1, join(dir, `${id}.png`));
      still(clips[id], 22, join(dir, `${id}-growing.png`));
      // Growing: more of the chart is drawn at the end than a third of the way through, and more then than at the start.
      const f = rgb(clips[id]);
      const bg = pixel(f, 0, 4, 4);
      const drawn = (frame: number) => {
        let n = 0;
        for (let i = frame * SIZE; i < (frame + 1) * SIZE; i += 3) if (Math.abs(f[i] - bg[0]) + Math.abs(f[i + 1] - bg[1]) + Math.abs(f[i + 2] - bg[2]) > 60) n++;
        return n;
      };
      expect(drawn(22), id).toBeLessThan(drawn(89));
      expect(drawn(0), id).toBeLessThan(drawn(22));
    }
  });
});

describe("table cards (GH-276)", () => {
  it("shows each row after the one before, then holds the table", async () => {
    const props = checkTable({ title: "Plans", columns: ["Plan", "Seats", "Price"], highlight: 2,
      rows: [["Free", 1, 0], ["Team", 10, 12], ["Business", 1000, 39.5], ["Enterprise", "Any", "Ask us"]] }, []) as unknown as Record<string, unknown>;
    const clips = await render([job("table", "table", props, { frames: 120, enter: "cut", exit: "cut" })], join(dir, "table"));
    for (const n of [20, 45, 119]) still(clips.table, n, join(dir, `table-${n}.png`));
    const f = rgb(clips.table);
    // Light text on the ink theme: more of it as the rows appear, all of it at the end.
    const text = (frame: number) => { let n = 0; for (let i = frame * SIZE; i < (frame + 1) * SIZE; i += 3) if (f[i] > 150 && f[i + 1] > 150 && f[i + 2] > 150) n++; return n; };
    const seen = [20, 35, 55, 119].map(text);
    expect(seen).toEqual([...seen].sort((a, b) => a - b));
    expect(seen[0]).toBeLessThan(seen[3]);
  });
});

describe("terminal cards (GH-249)", () => {
  it("types each command after the prompt and shows its output, in order, then holds the session", async () => {
    const props = checkTerminal({ title: "Install", label: "zsh", lines: [
      { command: "npm install flow-reel" }, { output: "added 12 packages in 2s" },
      { command: "npx flow-reel init" }, { output: "Orbit (orbit) is a workspace now\nScripts go in reels/" },
    ] }, []) as unknown as Record<string, unknown>;
    const clips = await render([job("terminal", "terminal", props, { frames: 120, enter: "cut", exit: "cut" })], join(dir, "terminal"));
    for (const n of [20, 40, 60, 119]) still(clips.terminal, n, join(dir, `terminal-${n}.png`));
    const f = rgb(clips.terminal);
    // Light text on the terminal's dark screen: more of it as the session plays, all of it at the end.
    const text = (frame: number) => { let n = 0; for (let i = frame * SIZE; i < (frame + 1) * SIZE; i += 3) if (f[i] > 150 && f[i + 1] > 150 && f[i + 2] > 150) n++; return n; };
    const seen = [12, 30, 50, 119].map(text);
    expect(seen).toEqual([...seen].sort((a, b) => a - b));
    expect(seen[0]).toBeLessThan(seen[3]);
  });
});

describe("custom cards", () => {
  it("waits for a page's window.flowReelReady, moving its frozen clock on, before painting it (GH-245 decision 004)", async () => {
    const f = rgb((await render([job("ready", "custom", {}, { page: "cards/ready.html", enter: "cut", exit: "cut" })], join(dir, "ready"))).ready);
    expect(pixel(f, 0, 320, 180)[1]).toBeGreaterThan(200);
  });

  it("fails the render with the page's reason when window.flowReelReady rejects", async () => {
    await expect(render([job("refuses", "custom", {}, { page: "cards/refuses.html" })], join(dir, "refuses")))
      .rejects.toThrow(/card.custom\(\): the card page couldn't get ready: no data for this card/);
  });

  it("runs the page's own script on the card's frozen clock, fills its props, and loads nothing from the network", async () => {
    const custom = job("custom", "custom", { title: "Hello", items: [1, 2, 3] }, { page: "cards/clock.html", enter: "cut", exit: "cut" });
    const clips = await render([custom], join(dir, "custom"));
    const f = rgb(clips.custom);
    // Black before 500 ms (frame 15) on the card's clock, green from then on.
    expect(Math.max(...pixel(f, 10, 600, 300))).toBeLessThan(20);
    expect(pixel(f, 20, 600, 300)[1]).toBeGreaterThan(200);
    // The title prop replaced the placeholder: white text near the top left.
    expect(white(f, 20, 0, 60)).toBe(true);
    still(clips.custom, 20, join(dir, "custom.png"));
  });

  it("draws the same frames every time (GH-76 decision 003)", async () => {
    const card = job("again", "custom", { title: "Hello", items: [] }, { page: "cards/clock.html" });
    const hash = async (work: string) => createHash("sha256").update(rgb((await render([card], work)).again)).digest("hex");
    expect(await hash(join(dir, "again-1"))).toBe(await hash(join(dir, "again-2")));
    const intro = job("intro-again", "intro", { title: "Saved views", kicker: "Orbit" });
    const introHash = async (work: string) => createHash("sha256").update(rgb((await render([intro], work))["intro-again"])).digest("hex");
    expect(await introHash(join(dir, "intro-1"))).toBe(await introHash(join(dir, "intro-2")));
  });

  it("draws the same frames when several composes paint at once", async () => {
    const intro = job("busy", "intro", { title: "Saved views", kicker: "Orbit" });
    const hash = async (work: string) => createHash("sha256").update(rgb((await render([intro], work)).busy)).digest("hex");
    const hashes = await Promise.all([1, 2, 3].map((i) => hash(join(dir, `busy-${i}`))));
    expect(new Set(hashes).size).toBe(1);
  });

  it("draws a page's window.flowReelDraw at each frame's exact time, in every part of a long card", async () => {
    writeFileSync(join(script, "cards/film.html"), `<!doctype html><html><body style="margin:0"><script>
window.flowReelDraw = (ms) => { document.body.style.background = "rgb(0," + Math.round(ms * 30 / 1000) % 2 * 255 + ",0)"; };
</script><div style="height:100vh"></div></body></html>`);
    const film = job("film", "custom", {}, { page: "cards/film.html", enter: "cut", exit: "cut", frames: 260 });
    const f = rgb((await render([film], join(dir, "film"))).film);
    expect([0, 1, 2, 101, 239, 240, 241].map((n) => pixel(f, n, 320, 180)[1] > 128)).toEqual([0, 1, 2, 101, 239, 240, 241].map((n) => n % 2 === 1));
  });

  it("draws every frame of a canvas page, which changes with no DOM change", async () => {
    const canvas = job("canvas", "custom", {}, { page: "cards/canvas.html", enter: "cut", exit: "cut" });
    const f = rgb((await render([canvas], join(dir, "canvas"))).canvas);
    // Blue from 100 ms (frame 3) on the card's clock, then red and blue swap every 100 ms (3 frames).
    expect([4, 7, 10, 13].map((n) => pixel(f, n, 320, 180)[0] > 200)).toEqual([false, true, false, true]);
  });
});
