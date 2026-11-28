// The answers a voice sent back (GH-196 decision 001): the run's process saves them, and the composer container turns
// each into the 24 kHz mono 16-bit WAV clip the reel uses.
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Voice } from "../ports.ts";
import { spokenFiles } from "../schema/files.ts";
import type { SpokenAudio } from "../schema/spoken.ts";
import { savedAnswer } from "../clips.ts";

/** Converts what the voice sent to 24 kHz mono 16-bit WAV at `file`. */
export function toWav(audio: SpokenAudio, file: string): Promise<void> {
  const input = audio.pcmRate ? ["-f", "s16le", "-ar", String(audio.pcmRate), "-ac", "1"] : [];
  return new Promise((resolve, reject) => {
    const child = spawn("ffmpeg", ["-v", "error", "-y", ...input, "-i", "pipe:0", "-ar", "24000", "-ac", "1",
      "-c:a", "pcm_s16le", "-f", "wav", file], { stdio: ["pipe", "ignore", "pipe"] });
    let diagnostics = "";
    child.stderr.on("data", (chunk: Buffer) => { diagnostics = (diagnostics + chunk).slice(-4096); });
    child.once("error", reject);
    child.stdin.on("error", () => {}); // reported with ffmpeg's diagnostics
    child.once("close", (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg could not read the audio: ${diagnostics.trim()}`))));
    child.stdin.end(audio.bytes);
  });
}

/** A voice that speaks from the answers saved in `dir`: each comment's clip is converted from its answer. */
export const spokenVoice = (voice: Voice["voice"], dir: string): Voice => ({
  voice,
  async synthesize(jobs) {
    for (const job of jobs) {
      const about = savedAnswer(dir, job.index, job.text, voice);
      if (!about) throw new Error(`step ${job.index + 1} has no answer from voice ${voice.adapter}`);
      try { await toWav({ bytes: readFileSync(join(dir, spokenFiles(job.index).audio)), pcmRate: about.pcmRate }, job.file); }
      catch (error) { throw new Error(`voice ${voice.adapter}, step ${job.index + 1}: ${(error as Error).message}`, { cause: error }); }
    }
  },
});
