// Runs in their own processes, with the real containers: watched, cancelled, killed and resumed (GH-117, GH-118).
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, readdirSync, statSync } from "node:fs";
import { type Server, createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { join, resolve } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { planReel } from "../../src/composer/phases/plan.ts";
import { openControl } from "../../src/host/control.ts";
import { readJournal } from "../../src/host/journal.ts";
import { runState } from "../../src/host/owner.ts";
import { failedPage } from "../../src/host/results.ts";
import { readCues, readPlan, readVoiced } from "../../src/host/reel.ts";
import type { Phase } from "../../src/run/phases.ts";
import type { Config } from "../../src/workspace/config.ts";
import { tone } from "./fixture-app.ts";
import { prepareImage } from "./image.ts";
import { type Project, cliEnv, lastRun, makeProject } from "./project.ts";

const OUT = resolve("test/e2e/out/runs");
const html = readFileSync(resolve("test/e2e/app/index.html"));
let server: Server;
let port: number;
let image: string;
/** What the app and the voice were asked. */
let [visits, spoken] = [0, 0];
/** Whether the voice answers. */
let silent = false;
/** What the form of the remote screen's test sent (GH-223). */
let typed: Record<string, string> | undefined;
const FORM = `<!doctype html><html><body style="font:20px sans-serif;padding:30px">
<form onsubmit="event.preventDefault(); fetch('/typed', { method: 'POST', body: JSON.stringify(Object.fromEntries(new FormData(this))) })">
<p><label>User <input name="user"></label></p><p><label>Password <input name="password" type="password"></label></p>
<p><label>Plan <select name="plan"><option>Free</option><option>Team</option><option>Enterprise</option></select></label></p>
<p><label>Note <input name="note" oninput="document.getElementById('ready').hidden = !this.value.endsWith('!')"></label></p>
<p id="ready" hidden>Ready</p><p><button>Done</button></p></form></body></html>`;

/** A page of magenta things a reel mustn't show: one at once, one in a frame, one that appears later (GH-225). */
const PRIVATE = `<!doctype html><html><body style="font:28px sans-serif;margin:30px;height:2400px">
<style>.private{background:#f0f;color:#000;width:260px;height:120px;margin:10px 0}</style>
<div class="private">ada@example.com</div>
<iframe style="border:0;width:300px;height:150px" srcdoc="<div style='background:#f0f;width:260px;height:120px'>in a frame</div>"></iframe>
<p id="ticker" style="background:#00f;color:#fff;width:260px;height:60px;margin:10px 0">0</p>
<script>let n = 0; setInterval(() => { document.getElementById("ticker").textContent = String(++n); }, 50);</script>
<p><span id="iban" style="display:inline-block;width:260px;height:60px"></span></p>
<p><button onclick="setTimeout(() => { document.body.insertAdjacentHTML('beforeend', '<div class=private>shown later</div>');
const iban = document.getElementById('iban'); iban.textContent = 'IBAN DE89 3704'; iban.style.background = '#f0f'; }, 300)">Show</button></p>
<p><label>Code <input></label></p></body></html>`;

/** An editor, as CodeMirror is one: it counts every change to its own DOM that it didn't make (GH-308). */
const EDITOR = `<!doctype html><html><body style="font:24px monospace;margin:30px">
<p>IBAN DE89 3704</p><div contenteditable="true" aria-label="Editor" style="min-height:200px;border:1px solid #888"></div>
<script>window.touched = [];
new MutationObserver((changes) => { for (const c of changes) if (c.type === "attributes") window.touched.push(c.attributeName); })
  .observe(document.querySelector("[contenteditable]"), { subtree: true, attributes: true });</script></body></html>`;

/** For each frame of a video, how many of its pixels at 96×54 are magenta, or `colour`; ffmpeg runs in the image. */
function magenta(video: string, colour = (r: number, g: number, b: number) => r > 170 && g < 100 && b > 170): number[] {
  const raw = execFileSync("docker", ["run", "--rm", "-u", `${process.getuid!()}:${process.getgid!()}`, "-v", `${resolve(video, "..")}:/r:ro`,
    "--entrypoint", "ffmpeg", image, "-v", "error", "-i", "/r/video.mp4", "-vf", "scale=96:54,format=rgb24", "-f", "rawvideo", "-"], { maxBuffer: 1 << 28 });
  const size = 96 * 54 * 3;
  return Array.from({ length: raw.length / size }, (_, frame) => {
    let n = 0;
    for (let i = frame * size; i < (frame + 1) * size; i += 3) if (colour(raw[i], raw[i + 1], raw[i + 2])) n++;
    return n;
  });
}

beforeAll(async () => {
  mkdirSync(OUT, { recursive: true });
  image = prepareImage("composer");
  server = createServer((req, res) => {
    if (req.method === "POST" && req.url === "/v1/audio/speech") {
      req.resume().on("end", () => {
        spoken++;
        if (!silent) res.writeHead(200, { "content-type": "audio/pcm" }).end(tone());
      });
      return;
    }
    if (req.method === "POST" && req.url === "/typed") {
      let body = "";
      req.setEncoding("utf8").on("data", (chunk: string) => { body += chunk; }).on("end", () => { typed = JSON.parse(body); res.end(); });
      return;
    }
    if (req.url === "/form") return void res.writeHead(200, { "content-type": "text/html" }).end(FORM);
    if (req.url === "/private") return void res.writeHead(200, { "content-type": "text/html" }).end(PRIVATE);
    if (req.url === "/editor") return void res.writeHead(200, { "content-type": "text/html" }).end(EDITOR);
    if (req.url === "/") visits++;
    res.writeHead(200, { "content-type": "text/html" }).end(html);
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  port = (server.address() as AddressInfo).port;
}, 900_000);

afterAll(() => { server?.closeAllConnections(); server?.close(); });

const SLOW = `import { script } from "flow-reel";
export default script({ url: "http://localhost:PORT/", viewport: [960, 540] }, async () => {
  console.log("the script is running");
  await new Promise((resolve) => setTimeout(resolve, 60_000));
});
`;
const SPOKEN = `import { script } from "flow-reel";
export default script({ url: "http://localhost:PORT/", viewport: [960, 540] }, async ({ page, comment }) => {
  comment("Type a name.");
  await page.getByRole("textbox", { name: "Name" }).fill("Ada");
  await page.getByRole("button", { name: "Save" }).comment("Save it.").click();
});
`;
const containers = (phase: string) => spawnSync("docker", ["ps", "--quiet", "--filter", `name=flow-reel-${phase}-`], { encoding: "utf8" }).stdout.trim();
const until = async (what: () => boolean) => {
  for (const deadline = Date.now() + 60_000; !what(); await sleep(100)) if (Date.now() > deadline) throw new Error("waited a minute");
};
const logOf = (project: Project) => { try { return readFileSync(join(lastRun(project), "log.txt"), "utf8"); } catch { return ""; } };
const workspace = (name: string, script: string, config: Partial<Config> = {}) => makeProject(join(OUT, name),
  { "demo.reel.ts": script.replace("PORT", String(port)) }, { voice: { adapter: "openai", baseUrl: `http://localhost:${port}/v1`, key: { name: "OPENAI_API_KEY", scope: "local" } }, ...config });
const composing = (project: Project) => {
  const child = spawn(process.execPath, ["dist/cli.js", "compose", join(project.scripts, "demo.reel.ts")], { env: cliEnv(), stdio: "ignore" });
  return { child, exited: new Promise<number | null>((done) => { child.on("exit", done); }) };
};
/** Async: the app is served by this process. */
const cli = async (project: Project, ...args: string[]) => {
  const child = spawn(process.execPath, [resolve("dist/cli.js"), ...args], { cwd: project.root, env: cliEnv() });
  const out = { stdout: "", stderr: "" };
  for (const stream of ["stdout", "stderr"] as const) child[stream].setEncoding("utf8").on("data", (text: string) => { out[stream] += text; });
  const status = await new Promise<number | null>((done) => { child.on("close", done); });
  return { status, ...out };
};
/** Kills a run's process, as a crash or a full memory does. */
const kill = (run: string) => process.kill(Number(spawnSync("pgrep", ["-f", `run-process.js ${run}`], { encoding: "utf8" }).stdout.trim()), "SIGKILL");
const inPhase = (run: string, phase: Phase) => readJournal(run).some((entry) => entry.type === "phase-started" && entry.phase === phase);

describe("a run's own process (GH-117)", () => {
  const start = async (name: string) => {
    const project = workspace(name, SLOW);
    const { child, exited } = composing(project);
    // A script's own output goes to the run's log.
    await until(() => logOf(project).includes("the script is running"));
    expect(containers("record")).not.toBe("");
    return { project, child, exited, run: lastRun(project) };
  };

  it("outlives the command and its terminal, and ends when it is cancelled", async () => {
    const { project, child, exited, run } = await start("closed");
    child.kill("SIGHUP");
    await exited;
    await sleep(3000);
    expect(containers("record")).not.toBe("");
    expect(runState(run)).toMatchObject({ state: "running", phase: "record" });
    expect(await cli(project, "cancel", "demo")).toMatchObject({ status: 0, stderr: "" });
    expect(runState(run)).toMatchObject({ state: "cancelled" });
    expect(containers("record")).toBe("");
    expect(readdirSync(project.scripts)).toEqual(["demo.reel.ts"]);
  }, 180_000);

  it("is cancelled by Ctrl+C in the compose that shows it", async () => {
    const { child, exited, run } = await start("interrupted");
    child.kill("SIGINT");
    expect(await exited).toBe(4);
    expect(runState(run)).toMatchObject({ state: "cancelled" });
    expect(containers("record")).toBe("");
  }, 180_000);

  it("takes its container with it when it is killed, and the next command says it stopped", async () => {
    const { project, exited, run } = await start("killed");
    kill(run);
    expect(await exited).toBe(3);
    await until(() => containers("record") === "");
    expect((await cli(project, "wait", "demo", "--json")).stdout).toContain('"state":"stopped","why":"its process ended"');
    expect(readdirSync(project.scripts)).toEqual(["demo.reel.ts"]);
  }, 180_000);
});

describe("a run that stopped (GH-118)", () => {
  it("goes on to its reel without repeating what it finished", async () => {
    const project = workspace("resumed", SPOKEN);
    [visits, spoken] = [0, 0];
    silent = true;
    const first = composing(project);
    await until(() => spoken === 2);
    const run = lastRun(project);
    kill(run);
    expect(await first.exited).toBe(3);
    await until(() => containers("voice") === "");
    expect((await cli(project, "watch", "demo")).stderr).toContain("goes on from its voice phase");

    silent = false;
    expect(await cli(project, "resume", "demo", "--detach")).toMatchObject({ status: 0 });
    await until(() => inPhase(run, "render"));
    kill(run);
    await until(() => containers("render") === "");
    const resumed = await cli(project, "resume", "demo");
    expect(resumed).toMatchObject({ status: 0 });
    expect(resumed.stderr).toMatch(/recording: already done\n.*voicing: already done\n.*planning: already done\n.*rendering\n[^]*composed/);

    // The script ran once, and nothing finished was spoken again: the two that were cut off, then both.
    expect(visits).toBe(1);
    expect(spoken).toBe(4);
    const { brand, sound } = JSON.parse(readFileSync(join(run, "request.json"), "utf8")) as Parameters<typeof planReel>[2];
    expect(readPlan(run)).toEqual(planReel(readCues(run), readVoiced(run), { brand, sound }));
    expect(await cli(project, "verify", join(project.output, "demo.reel"))).toMatchObject({ status: 0 });
    expect(readdirSync(project.scripts).sort()).toEqual(["demo.reel.ts", "out"]);
  }, 300_000);

  it("isn't recorded again", async () => {
    const project = workspace("lost", SLOW);
    const { exited } = composing(project);
    await until(() => logOf(project).includes("the script is running"));
    kill(lastRun(project));
    expect(await exited).toBe(3);
    expect(await cli(project, "resume", "demo")).toMatchObject({ status: 1, stderr: expect.stringContaining("(recording lost): `flow-reel compose reels/demo.reel.ts`") as string });
  }, 180_000);

  it("took longer than its limit: it fails, and its container is gone", async () => {
    const project = workspace("limit", SLOW, { limits: { record: 0.1 } });
    const { status, stderr } = await cli(project, "compose", join(project.scripts, "demo.reel.ts"));
    expect(status).toBe(1);
    expect(stderr).toContain("failed: recording took longer than its limit of 0.1 minutes (limits.record in flow-reel.json)");
    expect(containers("record")).toBe("");
  }, 180_000);
});

it("takes turns with another run at heavy work (GH-119)", async () => {
  const runs = [workspace("turn-1", SPOKEN), workspace("turn-2", SPOKEN)].map((project) => ({ project, ...composing(project) }));
  expect(await Promise.all(runs.map(({ exited }) => exited))).toEqual([0, 0]);
  const work = runs.flatMap(({ project }) => {
    const journal = readJournal(lastRun(project));
    const at = (type: string, phase: Phase) => Date.parse(journal.find((entry) => entry.type === type && "phase" in entry && entry.phase === phase)!.at);
    return (["record", "render"] as const).map((phase) => ({ from: at("phase-started", phase), to: at("phase-finished", phase) }));
  }).sort((a, b) => a.from - b.from);
  expect(work).toHaveLength(4);
  for (const [i, { from }] of work.entries()) expect(i === 0 || from >= work[i - 1].to).toBe(true);
}, 300_000);

it("records a reel held three times as it records one never held, and leaves the holds out (GH-222)", async () => {
  const FIVE = `import { script } from "flow-reel";
export default script({ url: "http://localhost:PORT/", viewport: [960, 540] }, async ({ page, comment }) => {
  const name = page.getByRole("textbox", { name: "Name" });
  for (const text of ["A", "Ad", "Ada", "Ada L"]) await name.comment(\`Type \${text}.\`).fill(text);
  await page.getByRole("button", { name: "Save" }).comment("Save it.").click();
});
`;
  const [never, held] = [workspace("never-held", FIVE), workspace("held-thrice", FIVE)];
  const plain = composing(never);
  expect(await plain.exited).toBe(0);

  const holding = composing(held);
  await until(() => { try { return inPhase(lastRun(held), "record"); } catch { return false; } });
  const run = lastRun(held);
  const control = await openControl(run, "a test");
  await control.send("hold");
  for (const [step, next] of [[0, "step"], [1, "step"], [2, "release"]] as const) {
    await until(() => readJournal(run).some((entry) => entry.type === "held" && entry.gate.before === "step" && entry.gate.step === step));
    await sleep(1500);
    await control.send(next);
  }
  expect(await holding.exited).toBe(0);
  control.close();

  const cues = readCues(run);
  expect(cues.capture.gaps).toHaveLength(3);
  expect(readFileSync(join(run, "log.txt"), "utf8")).not.toContain("capture-");
  const reel = (project: Project) => JSON.parse(readFileSync(join(project.output, "demo.reel", "transcript.json"), "utf8")) as
    { video: { durationMs: number }; steps: { startMs: number; endMs: number }[] };
  const [a, b] = [reel(never), reel(held)];
  expect(b.steps).toHaveLength(a.steps.length);
  // The holds' 1.5 s and each part's marker are left out: a few frames apart, where the parts meet.
  expect(Math.abs(b.video.durationMs - a.video.durationMs)).toBeLessThan(1000);
  expect(await cli(held, "verify", join(held.output, "demo.reel"))).toMatchObject({ status: 0 });
}, 300_000);

it("takes a person's mouse, keys and paste in a held recording, and keeps none of it (GH-223)", async () => {
  const project = workspace("remote", `import { script } from "flow-reel";
export default script({ url: "http://localhost:PORT/form", viewport: [960, 540] }, async ({ page }) => {
  await page.getByRole("textbox", { name: "User" }).comment("Sign in.").click();
  await page.getByRole("button", { name: "Done" }).comment("Send it.").click();
  await page.waitForTimeout(500);
});
`);
  const [password, note] = [`pw-${Date.now().toString(36)}`, `pasted-${Math.random().toString(36).slice(2)}`];
  typed = undefined;
  const running = composing(project);
  await until(() => { try { return inPhase(lastRun(project), "record"); } catch { return false; } });
  const run = lastRun(project);
  const control = await openControl(run, "a test");
  await control.send("hold");
  const heldAt = (step: number) => readJournal(run).some((entry) => entry.type === "held" && entry.gate.before === "step" && entry.gate.step === step);
  await until(() => heldAt(0));
  await control.send("step");
  await until(() => heldAt(1));
  const target = readJournal(run).flatMap((entry) => entry.type === "progress" && entry.what.type === "target" ? [entry.what] : []).at(-1);
  const [x, y, w, h] = target!.box as number[];
  const keys = async (...names: string[]) => { for (const key of names) { await control.input({ type: "key", key }); await sleep(150); } };
  await control.input({ type: "move", x: x + w / 2, y: y + h / 2 });
  await control.input({ type: "down", x: x + w / 2, y: y + h / 2 });
  await control.input({ type: "up", x: x + w / 2, y: y + h / 2 });
  await control.input({ type: "key", key: "a", ctrl: true });
  await keys(..."grace", "Tab", ...password, "Tab");
  // The select's menu is a window of its own, drawn outside the page.
  await control.input({ type: "key", key: "ArrowDown", alt: true });
  await sleep(800);
  await keys("ArrowDown", "ArrowDown", "Enter", "Tab");
  await control.input({ type: "paste", text: note });
  await sleep(500);
  await control.send("release");
  expect(await running.exited).toBe(0);
  control.close();

  expect(typed).toEqual({ user: "grace", password, plan: "Enterprise", note });
  const holding = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return holding(path);
    if (!statSync(path).isFile()) return [];
    const text = readFileSync(path).toString("latin1");
    return text.includes(password) || text.includes(note) ? [path] : [];
  });
  expect([...holding(run), ...holding(join(project.output, "demo.reel"))]).toEqual([]);
}, 300_000);

it("asks a person in a recording, takes the value they type and the screen they use, and keeps none of it (GH-224)", async () => {
  const project = workspace("interrupt", `import { script } from "flow-reel";
export default script({ url: "http://localhost:PORT/form", viewport: [960, 540] }, async ({ page, interrupt }) => {
  const code = await interrupt("Type the code", { input: "secret" });
  await page.getByLabel("Password").comment("Fill it in.").fill(code);
  await interrupt("Type a note", { until: page.getByText("Ready") });
  await page.getByRole("button", { name: "Done" }).comment("Send it.").click();
  await page.waitForTimeout(500);
});
`);
  // The element the second interrupt waits for appears with the note's last character.
  const [code, note] = [`code-${Date.now().toString(36)}`, `note-${Math.random().toString(36).slice(2)}!`];
  typed = undefined;
  const running = composing(project);
  await until(() => { try { return inPhase(lastRun(project), "record"); } catch { return false; } });
  const run = lastRun(project);
  const asked = (message: string) => readJournal(run).some((entry) => entry.type === "held" && entry.interrupt?.message === message);
  const control = await openControl(run, "a test");
  await until(() => asked("Type the code"));
  await sleep(1000);
  await control.answer(code);
  await until(() => asked("Type a note"));
  for (const key of ["Tab", "Tab", ...note]) { await control.input({ type: "key", key }); await sleep(100); }
  expect(await running.exited).toBe(0);
  control.close();

  // The code was filled into a password field: the reel's typing holds only its mask.
  expect(typed).toMatchObject({ password: code, note });
  expect(readJournal(run).map(({ type }) => type)).toContain("stepped-in");
  const holding = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return holding(path);
    if (!statSync(path).isFile()) return [];
    const text = readFileSync(path).toString("latin1");
    return text.includes(code) || text.includes(note) ? [path] : [];
  });
  expect([...holding(run), ...holding(join(project.output, "demo.reel"))]).toEqual([]);
  expect(readCues(run).capture.gaps).toHaveLength(2);
  expect(await cli(project, "verify", join(project.output, "demo.reel"))).toMatchObject({ status: 0 });
}, 300_000);

it("goes on unattended past an interrupt that resolves by itself, and fails on one that needs a person (GH-224)", async () => {
  const asking = (options: string) => `import { script } from "flow-reel";
export default script({ url: "http://localhost:PORT/form", viewport: [960, 540] }, async ({ page, interrupt }) => {
  await interrupt("Log in", ${options});
  await page.getByRole("textbox", { name: "User" }).fill("ada");
});
`;
  const [passes, fails] = [workspace("unattended-passes", asking('{ autoResolve: true, timeout: 60_000 }')), workspace("unattended-fails", asking("{}"))];
  const passed = await cli(passes, "check", join(passes.scripts, "demo.reel.ts"), "--unattended");
  expect(passed.status, passed.stderr).toBe(0);
  const failed = await cli(fails, "check", join(fails.scripts, "demo.reel.ts"), "--unattended");
  expect(failed.status).toBe(1);
  expect(failed.stderr).toContain('interrupt("Log in") needs a person, and nobody answers an unattended run');
}, 300_000);

it("leaves an editor's own DOM alone while it covers by text, so typing there comes out as typed (GH-308)", async () => {
  const project = workspace("redact-editor", `import { script } from "flow-reel";
export default script({ url: "http://localhost:PORT/editor", viewport: [960, 540] }, async ({ page }) => {
  await page.getByText(/IBAN/).redact();
  const editor = page.locator("[contenteditable]");
  await editor.click();
  await editor.pressSequentially("def chatbot(state):\\nreturn state");
  const touched = await page.evaluate(() => (window as unknown as { touched: string[] }).touched);
  if (touched.length) throw new Error("the editor's DOM was changed: " + touched.join(", "));
  const text = await editor.innerText();
  if (text !== "def chatbot(state):\\nreturn state") throw new Error("typed " + JSON.stringify(text));
});
`);
  const checked = await cli(project, "check", join(project.scripts, "demo.reel.ts"));
  expect(checked.status, checked.stderr + logOf(project)).toBe(0);
}, 300_000);

it("covers what it redacts in every frame of the reel, in a frame and once it appears, and keeps what is typed there as a mask (GH-225)", async () => {
  const project = workspace("redact", `import { script } from "flow-reel";
export default script({ url: "http://localhost:PORT/private", viewport: [960, 540] }, async ({ page }) => {
  await page.locator(".private").redact();
  await page.frameLocator("iframe").getByText("in a frame").redact();
  await page.getByText(/IBAN/).redact();
  const code = page.getByLabel("Code");
  await code.redact();
  await page.getByRole("button", { name: "Show" }).comment("Show the rest.").click();
  await page.getByText("shown later").waitFor();
  await code.comment("Type the code.").fill("typed-unseen");
  await page.mouse.wheel(0, 400);
  await page.waitForTimeout(500);
});
`);
  const composed = await cli(project, "compose", join(project.scripts, "demo.reel.ts"));
  expect(composed.status, composed.stderr).toBe(0);
  const reel = join(project.output, "demo.reel");
  const frames = magenta(join(reel, "video.mp4"));
  expect(frames.length).toBeGreaterThan(30);
  // A magenta box is about 300 cells; none shows in any frame.
  expect(frames.filter((n) => n > 40)).toEqual([]);
  const run = lastRun(project);
  // The run keeps a copy of the script, which says what it types.
  const holding = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return path === join(run, "scripts") ? [] : holding(path);
    return statSync(path).isFile() && readFileSync(path).toString("latin1").includes("typed-unseen") ? [path] : [];
  });
  expect([...holding(run), ...holding(reel)]).toEqual([]);
}, 300_000);

it("leaves what changes alone when no cover matches by text (GH-225)", async () => {
  const project = workspace("redact-ids", `import { script } from "flow-reel";
export default script({ url: "http://localhost:PORT/private", viewport: [960, 540] }, async ({ page }) => {
  await page.locator(".private").redact();
  await page.getByRole("button", { name: "Show" }).comment("Show the rest.").click();
  await page.waitForTimeout(1500);
});
`);
  const composed = await cli(project, "compose", join(project.scripts, "demo.reel.ts"));
  expect(composed.status, composed.stderr).toBe(0);
  // The ticker changes 20 times a second; it is blue in every frame.
  const blue = magenta(join(project.output, "demo.reel", "video.mp4"), (r, g, b) => r < 60 && g < 60 && b > 200);
  expect(blue.filter((n) => n < 40)).toEqual([]);
}, 300_000);

describe("a GIF of a reel (GH-187)", () => {
  it("is made in the image by a run of its own, beside the reel and under 10 MB, and leaves the reel as it was", async () => {
    const project = workspace("gif", SPOKEN);
    const script = join(project.scripts, "demo.reel.ts");
    const none = await cli(project, "export", script, "--gif");
    expect(none.status).toBe(1);
    expect(none.stderr).toContain("demo has no reel to make a GIF of");
    const composed = await cli(project, "compose", script);
    expect(composed.status, composed.stderr).toBe(0);
    const { status, stderr } = await cli(project, "export", script, "--gif");
    expect(status, stderr).toBe(0);
    expect(stderr).toContain("making the GIF");
    const made = join(project.root, /made (\S+\.gif)/.exec(stderr)![1]!);
    const gif = readFileSync(made);
    expect(gif.subarray(0, 6).toString()).toBe("GIF89a");
    expect(gif.length).toBeLessThanOrEqual(10 * 1024 * 1024);
    expect(gif.readUInt16LE(6)).toBe(800);
    const reel = made.replace(/\.gif$/, ".reel");
    expect(readdirSync(reel)).not.toContain("demo.gif");
    expect((await cli(project, "verify", reel)).status).toBe(0);
    expect((await cli(project, "runs", "--json")).stdout).toContain('"state":"done"');
    // The same reel as a vertical and a square reel, cropped along its focus track, with its sound (GH-294).
    for (const [shape, size] of [["vertical", "1080,1920"], ["square", "1080,1080"]] as const) {
      const made = await cli(project, "export", script, `--${shape}`);
      expect(made.status, made.stderr).toBe(0);
      const file = join(project.root, new RegExp(`made (\\S+\\.${shape}\\.mp4)`).exec(made.stderr)![1]!);
      expect(execFileSync("ffprobe", ["-v", "error", "-show_entries", "stream=codec_type,width,height", "-of", "csv=p=0", file],
        { encoding: "utf8" }).trim().split("\n").sort()).toEqual(["audio", `video,${size}`]);
    }
    expect((await cli(project, "verify", reel)).status).toBe(0);
  }, 420_000);
});

describe("a check (GH-168)", () => {
  it("replays the steps in the app and ends done, with nothing voiced or published", async () => {
    const project = workspace("check-works", SPOKEN);
    const before = spoken;
    const { status, stderr } = await cli(project, "check", join(project.scripts, "demo.reel.ts"));
    expect(status, stderr).toBe(0);
    expect(stderr).toContain("checking");
    expect(stderr).toContain("step 2: Save it.");
    expect(stderr).toContain("checked demo: every step worked in the app");
    expect(spoken).toBe(before);
    expect(readdirSync(project.scripts)).toEqual(["demo.reel.ts"]);
    const steps = JSON.parse(readFileSync(join(lastRun(project), "check", "steps.json"), "utf8"));
    expect(steps.steps.map(({ comment }: { comment?: string }) => comment)).toEqual(["Type a name.", "Save it."]);
    expect((await cli(project, "runs", "--json")).stdout).toContain('"state":"done"');
  }, 180_000);

  it("gives the page the computer's date, or the script's date (GH-220)", async () => {
    const year = (date: string, expected: number) => `import { script } from "flow-reel";
export default script({ url: "http://localhost:PORT/", viewport: [960, 540]${date} }, async ({ page, comment }) => {
  const year = await page.evaluate(() => new Date().getUTCFullYear());
  if (year !== ${expected}) throw new Error(\`the page's year is \${year}\`);
  comment("Type a name.");
  await page.getByRole("textbox", { name: "Name" }).fill("Ada");
});
`;
    for (const [name, date, expected] of [["date-real", "", new Date().getUTCFullYear()], ["date-fixed", ', date: "2031-02-03T10:00:00Z"', 2031]] as const) {
      const project = workspace(`check-${name}`, year(date, expected));
      const { status, stderr } = await cli(project, "check", join(project.scripts, "demo.reel.ts"));
      expect(status, stderr).toBe(0);
    }
  }, 240_000);

  it("fails at the step whose button is gone, and says how to check again", async () => {
    const project = workspace("check-fails", SPOKEN.replace('{ name: "Save" }', '{ name: "Save view" }'), { limits: { record: 1, voice: 60, render: 120 } });
    const { status, stderr } = await cli(project, "check", join(project.scripts, "demo.reel.ts"));
    expect(status, stderr).toBe(1);
    expect(stderr).toContain("step 2: Save it.");
    expect(stderr).toMatch(/failed: [\s\S]*Save view/);
    expect(stderr).toContain("flow-reel check");
    expect(runState(lastRun(project))).toMatchObject({ state: "failed", kind: "check", ended: { phase: "check" } });
    // What the app showed (GH-170).
    expect(failedPage(lastRun(project))?.page).toMatchObject({ script: "demo.reel.ts", step: { index: 1, comment: "Save it.", line: 5 },
      target: expect.stringContaining("Save view"), elements: [{ name: "Save" }] });
  }, 180_000);
});
