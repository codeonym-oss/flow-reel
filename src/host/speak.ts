// The voice phase's first part (GH-112 decision 001): the run's process asks the voice for each comment that no clip of
// the reel before covers and no saved answer covers, and saves each answer in the run's `spoken/` folder. The composer
// container then turns them into clips, offline. The local voice is asked at its server, one comment at a time, since it
// speaks one at a time (GH-197 decision 002).
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { savedAnswer, toVoice } from "../composer/clips.ts";
import { SPOKEN_DIR, spokenFiles } from "../composer/schema/files.ts";
import type { Spoken } from "../composer/schema/spoken.ts";
import { KNOWN, type VoiceSettings, voiceName } from "../settings.ts";
import { writeDurable } from "./files.ts";
import { type ClientOptions, voiceClient } from "./voice-client.ts";

export interface SpeakOptions extends ClientOptions {
  /** The local voice's server, started when it is needed: its endpoint root. */
  localServer?: () => Promise<string>;
}
import { readCues } from "./reel.ts";

export const spokenDir = (runDir: string): string => join(runDir, SPOKEN_DIR);

/** Asks the voice for what is missing; resolves once every comment to voice has its answer. */
export async function speak(runDir: string, settings: VoiceSettings, { localServer, ...options }: SpeakOptions = {}): Promise<void> {
  const name = voiceName(settings);
  const dir = spokenDir(runDir);
  const jobs = toVoice(readCues(runDir).steps, name, join(runDir, "previous"))
    .filter((job) => !savedAnswer(dir, job.index, job.text, name));
  if (!jobs.length) return;
  let voice;
  if (KNOWN.voices[settings.adapter].cloud) voice = voiceClient(settings, options);
  else {
    if (!localServer) throw new Error(`voice ${settings.adapter} needs its server`);
    voice = voiceClient({ ...settings, model: settings.adapter, baseUrl: await localServer() },
      { concurrency: 1, timeoutMs: 900_000, ...options });
  }
  mkdirSync(dir, { recursive: true });
  await voice.speak(jobs, (job, audio) => {
    const files = spokenFiles(job.index);
    const about: Spoken = { version: 1, text: job.text, voice: voice.voice, ...(audio.pcmRate ? { pcmRate: audio.pcmRate } : {}) };
    writeDurable(join(dir, files.audio), audio.bytes);
    // Written last, so an answer counts only once its audio is there.
    writeDurable(join(dir, files.about), `${JSON.stringify(about, null, 2)}\n`);
  });
}
