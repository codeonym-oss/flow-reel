// Runs a run's phases. Recording, checking, voicing, rendering and making a GIF happen in containers; planning and publishing in
// this process, and so does asking the voice, before its container converts the answers.
import { randomUUID } from "node:crypto";
import { constants, copyFileSync, existsSync, mkdirSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { planReel } from "../composer/phases/plan.ts";
import { FOCUS_FILE, GIF_FILE, PLAN_FILE, VOICED_FILE, reframedFile } from "../composer/schema/files.ts";
import type { ContainerRequest } from "../container/protocol.ts";
import type { Phase } from "../run/phases.ts";
import { type PhaseHooks, runContainer } from "./container.ts";
import type { Published } from "./driver.ts";
import type { Engine } from "./engine.ts";
import { publishReel } from "./publish.ts";
import { buildReel, readCues, readVoiced, reelDir } from "./reel.ts";
import { makeResult, resultDir } from "./results.ts";
import { type Run, dataOf } from "./run-folder.ts";
import { voiceKey } from "./keys.ts";
import { exportFile } from "../workspace/workspace.ts";
import { speak, spokenDir } from "./speak.ts";
import { startVoiceServer } from "./voice-server.ts";

export interface Composing {
  run: Run;
  engine: Engine;
  image: string;
}

const containerRequest = ({ request }: Run, phase: Exclude<ContainerRequest["phase"], "gif" | "reframe">): ContainerRequest => {
  const { script, settings, brand, unattended } = request;
  if (phase === "record" || phase === "check") return { phase, script: script.path, brand, integration: settings.integration, ...(unattended ? { unattended } : {}) };
  return phase === "voice" ? { phase, voice: settings.voice! } : { phase, brand };
};

/** Runs one phase, whose inputs are ready, and keeps its result. */
export async function runPhase(phase: Phase, { run, engine, image }: Composing, hooks: PhaseHooks): Promise<Published | void> {
  const { dir, request } = run;
  const container = (phase: "record" | "voice" | "render" | "check") => makeResult(dir, phase, (out) => runContainer({ engine, image,
    name: `flow-reel-${phase}-${randomUUID()}`, runDir: dir, out, request: containerRequest(run, phase),
    uid: process.getuid?.() ?? 1000, gid: process.getgid?.() ?? 1000 }, hooks));
  switch (phase) {
    case "voice":
      // Without a voice, nothing is spoken: the reel is silent, with captions (GH-112 decision 003).
      if (!request.settings.voice) return makeResult(dir, phase, async (out) => writeFileSync(join(out, VOICED_FILE), `${JSON.stringify({ version: 1, clips: [] }, null, 2)}\n`));
      await speak(dir, request.settings.voice, { localServer: () => startVoiceServer(engine, request.flowReel, hooks.log),
        key: voiceKey(dataOf(dir), request.settings.voice, request.workspace.id) });
      mkdirSync(spokenDir(dir), { recursive: true });
      return container(phase);
    case "record": case "render": case "check":
      return container(phase);
    case "plan":
      return makeResult(dir, phase, async (out) => {
        const plan = planReel(readCues(dir), readVoiced(dir), { brand: request.brand, sound: request.sound });
        writeFileSync(join(out, PLAN_FILE), `${JSON.stringify(plan, null, 2)}\n`);
      });
    case "publish":
      return publishReel(run, await buildReel(dir, request.flowReel), hooks.signal);
    case "gif": {
      // The run works on a copy of the reel's video, so a compose meanwhile doesn't change it (GH-187 decision 001).
      const video = join(request.reel, "video.mp4");
      if (!existsSync(video)) throw new Error(`${request.script.name} has no reel to make a GIF of`);
      mkdirSync(reelDir(dir), { recursive: true });
      copyFileSync(video, join(reelDir(dir), "video.mp4"), constants.COPYFILE_FICLONE);
      await makeResult(dir, phase, (out) => runContainer({ engine, image, name: `flow-reel-${phase}-${randomUUID()}`, runDir: dir, out,
        request: { phase }, uid: process.getuid?.() ?? 1000, gid: process.getgid?.() ?? 1000 }, hooks));
      const file = exportFile(request.reel, "gif");
      copyFileSync(join(resultDir(dir, phase), GIF_FILE), `${file}.tmp`);
      renameSync(`${file}.tmp`, file);
      return;
    }
    case "reframe": {
      // As a gif does, it works on a copy: the video, and the focus track and captions it reads (GH-294).
      const shape = request.kind === "square" ? "square" : "vertical";
      if (!existsSync(join(request.reel, "video.mp4"))) throw new Error(`${request.script.name} has no reel to make a ${shape} reel of`);
      mkdirSync(reelDir(dir), { recursive: true });
      for (const name of ["video.mp4", FOCUS_FILE, "captions.srt"]) {
        if (existsSync(join(request.reel, name))) copyFileSync(join(request.reel, name), join(reelDir(dir), name), constants.COPYFILE_FICLONE);
      }
      await makeResult(dir, phase, (out) => runContainer({ engine, image, name: `flow-reel-${phase}-${randomUUID()}`, runDir: dir, out,
        request: { phase, shape }, uid: process.getuid?.() ?? 1000, gid: process.getgid?.() ?? 1000 }, hooks));
      const file = exportFile(request.reel, shape);
      copyFileSync(join(resultDir(dir, phase), reframedFile(shape)), `${file}.tmp`);
      renameSync(`${file}.tmp`, file);
      return;
    }
  }
}
