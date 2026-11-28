// The voice phase's first part (GH-112 decision 001): the run's process asks a cloud voice for each comment that no clip
// of the reel before covers and no saved answer covers, and saves each answer in the run's `spoken/` folder. The
// composer container then turns them into clips, offline.
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { savedAnswer, toVoice } from "../composer/clips.ts";
import { SPOKEN_DIR, spokenFiles } from "../composer/schema/files.ts";
import type { Spoken } from "../composer/schema/spoken.ts";
import type { VoiceSettings } from "../settings.ts";
import { writeDurable } from "./files.ts";
import { type CloudOptions, cloudVoice } from "./cloud-voice.ts";
import { readCues } from "./reel.ts";

export const spokenDir = (runDir: string): string => join(runDir, SPOKEN_DIR);

/** Asks the voice for what is missing; resolves once every comment to voice has its answer. */
export async function speak(runDir: string, settings: VoiceSettings, options: CloudOptions = {}): Promise<void> {
  const voice = cloudVoice(settings, options);
  const dir = spokenDir(runDir);
  const jobs = toVoice(readCues(runDir).steps, voice.voice, join(runDir, "previous"))
    .filter((job) => !savedAnswer(dir, job.index, job.text, voice.voice));
  if (!jobs.length) return;
  mkdirSync(dir, { recursive: true });
  await voice.speak(jobs, (job, audio) => {
    const files = spokenFiles(job.index);
    const about: Spoken = { version: 1, text: job.text, voice: voice.voice, ...(audio.pcmRate ? { pcmRate: audio.pcmRate } : {}) };
    writeDurable(join(dir, files.audio), audio.bytes);
    // Written last, so an answer counts only once its audio is there.
    writeDurable(join(dir, files.about), `${JSON.stringify(about, null, 2)}\n`);
  });
}
