#!/usr/bin/env node
// The composer image's entry point: runs one phase of a run, with the adapters chosen here.
import { join } from "node:path";
import { drawing } from "../adapters/chromium/gpu.ts";
import { chromiumPainter } from "../adapters/chromium/painter.ts";
import { chromiumProjector } from "../adapters/chromium/projector.ts";
import { playwright } from "../adapters/playwright/integration.ts";
import type { Film } from "../composer/media/film.ts";
import { check } from "../composer/phases/check.ts";
import { type Live, record } from "../composer/phases/record.ts";
import { render } from "../composer/phases/render.ts";
import { makeGif } from "../composer/media/gif.ts";
import { FONTS_DIR } from "../composer/media/fonts.ts";
import { reframe } from "../composer/media/reframe.ts";
import { voice } from "../composer/phases/voice.ts";
import { holds } from "../composer/holds.ts";
import { readInput } from "../composer/input.ts";
import type { Integration, Session } from "../composer/ports.ts";
import { readJson } from "../composer/schema/read.ts";
import { type CueSheet, validateCues } from "../composer/schema/cues.ts";
import { CAPTURE_DIR, CUES_FILE, PLAN_FILE } from "../composer/schema/files.ts";
import { type Plan, validatePlan } from "../composer/schema/plan.ts";
import { spokenVoice } from "../composer/media/spoken.ts";
import { voiceName } from "../settings.ts";
import { type ContainerInput, type ContainerMessage, type ContainerRequest, MOUNTS, lineReader } from "./protocol.ts";

const INTEGRATIONS: Record<string, Integration> = { playwright };


// The messages are this program's alone: whatever else writes to the output, such as a script's console.log, goes to
// the log.
const write = process.stdout.write.bind(process.stdout);
process.stdout.write = process.stderr.write.bind(process.stderr) as typeof process.stdout.write;
/** Resolves once the message has left, so that exiting right after doesn't lose it. */
const send = (message: ContainerMessage) => new Promise<void>((resolve) => { write(`${JSON.stringify(message)}\n`, () => resolve()); });
const report = (message: ContainerMessage) => { void send(message); };

// The script stops before a step while the run's process holds it (GH-222 decision 002); stopped there, the person
// uses the screen (GH-223).
let stopped = false;
const stop = () => { stopped = true; };
const held = holds({
  held(step) { stop(); report({ type: "gate", step }); },
  asked(question) { stop(); report({ type: "interrupt", question }); },
  resolved() { report({ type: "resolved" }); },
});

async function run(request: ContainerRequest): Promise<void> {
  switch (request.phase) {
    case "record":
      return record({ scriptsDir: MOUNTS.scripts, script: request.script, brand: request.brand, out: MOUNTS.out },
        INTEGRATIONS[request.integration], report, held, unattended, live);
    case "check":
      return check({ scriptsDir: MOUNTS.scripts, script: request.script, brand: request.brand, out: MOUNTS.out },
        INTEGRATIONS[request.integration], report, held, unattended, live);
    case "voice":
      return voice({ cues: readJson<CueSheet>(join(MOUNTS.record, CUES_FILE), validateCues), previous: MOUNTS.previous, out: MOUNTS.out },
        // The run's process asked the voice, and saved its answers (GH-112 decision 001).
        spokenVoice(voiceName(request.voice), MOUNTS.spoken), report);
    case "render":
      console.error(`flow-reel: drawing on ${(await drawing()).gpu ?? "the CPU: no GPU was found"}`);
      return render({ plan: readJson<Plan>(join(MOUNTS.plan, PLAN_FILE), validatePlan), capture: join(MOUNTS.record, CAPTURE_DIR),
        audioRoot: MOUNTS.voice, scriptsDir: MOUNTS.scripts, brand: request.brand, out: MOUNTS.out }, chromiumPainter, chromiumProjector, report);
    case "gif":
      return makeGif(join(MOUNTS.reel, "video.mp4"), MOUNTS.out);
    case "reframe":
      return void await reframe(MOUNTS.reel, MOUNTS.out, request.shape, FONTS_DIR);
  }
}

const request = JSON.parse(process.argv[2] ?? "{}") as ContainerRequest;
const unattended = (request.phase === "record" || request.phase === "check") && request.unattended === true;

// While someone watches the recording, they are sent the film's latest picture (GH-138 decisions 001 to 003); while the
// run is held they use the app, and the pictures come faster (GH-223).
const PICTURE_MS = 250, HELD_PICTURE_MS = 80;
let watching = false;
let film: Film | undefined;
let session: Session | undefined;
let sent: Buffer | undefined;
const live: Live = { session(now) { session = now; }, filming(now) { film = now; } };
const picture = () => {
  setTimeout(picture, stopped ? HELD_PICTURE_MS : PICTURE_MS).unref();
  const jpeg = watching ? film?.latest() : undefined;
  // A picture still waiting to leave is enough: newer ones are dropped meanwhile (decision 002).
  if (!jpeg || jpeg === sent || process.stdout.writableLength) return;
  sent = jpeg;
  write(`${JSON.stringify({ type: "picture", jpeg: jpeg.toString("base64") } satisfies ContainerMessage)}\n`);
};
picture();
let played = Promise.resolve();
const input = lineReader((line) => {
  if ((line === "step" || line === "release" || line.startsWith("answer "))) stopped = false;
  if (line === "hold" || line === "step" || line === "release" || line.startsWith("answer ")) return held.input(line);
  // Played and forgotten: an input that isn't one is dropped, and nothing says what it held (decision 003).
  if (line.startsWith("input ")) {
    if (!stopped) return;
    try { const event = readInput(JSON.parse(line.slice("input ".length)));
      played = played.then(() => session?.play(event)).catch(() => {});
    } catch { /* dropped */ }
    return;
  }
  if (request.phase !== "record" || (line !== "watch" && line !== "unwatch")) return;
  watching = (line as ContainerInput) === "watch";
  sent = undefined;
});

// The run's process holds the other end of the input: when it dies, this container has nobody to work for.
process.stdin.setEncoding("utf8").on("data", (chunk: string) => input.push(chunk))
  .on("close", () => process.exit(1)).on("error", () => process.exit(1));

run(request).then(() => { write("", () => process.exit(0)); }, async (error: Error) => {
  console.error(error.stack ?? error.message);
  await send({ type: "failed", message: error.message });
  process.exit(1);
});
