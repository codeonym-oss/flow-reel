// Voices a script's comments through the voice port and records each clip's measured metadata. A comment the
// previous reel already voiced the same way reuses its clip (the reel cache, GH-33 decision 002).
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync } from "node:fs";
import { basename, join } from "node:path";
import { normalize, previousClips, sha256 } from "../clips.ts";
import { clipPace } from "../pacing.ts";
import type { ClipRequest, Voice } from "../ports.ts";
import type { TranscriptStep } from "../schema/transcript.ts";

function clipMetadata(job: ClipRequest, audioDir: string) {
  try {
    const { streams: [audio], format } = JSON.parse(execFileSync("ffprobe", ["-v", "error",
      "-select_streams", "a:0", "-show_entries", "stream=codec_name,channels,duration:format=format_name",
      "-of", "json", job.file], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }));
    const durationMs = Math.round(Number(audio?.duration) * 1000);
    if (format.format_name !== "wav" || audio?.codec_name !== "pcm_s16le" || audio.channels !== 1
      || !Number.isFinite(durationMs) || durationMs <= 0) throw new Error("expected nonempty mono PCM16 WAV");
    return {
      file: `${basename(audioDir)}/${basename(job.file)}`, durationMs,
      sha256: sha256(readFileSync(job.file)),
    };
  } catch (error) {
    throw new Error(`step ${job.index + 1} audio is invalid: ${(error as Error).message}`, { cause: error });
  }
}

/** Trims a clip to its speech and slows one that rushes (pacing.ts), in its own voice's pitch. */
function paceClip({ file, text }: ClipRequest): void {
  const RATE = 24000;
  const raw = execFileSync("ffmpeg", ["-v", "error", "-nostdin", "-i", file, "-f", "s16le", "-ar", String(RATE), "-ac", "1", "-"], { maxBuffer: 256 << 20 });
  const pace = clipPace(new Int16Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + (raw.length & ~1))), RATE, text);
  if (!pace) return;
  const paced = `${file}.paced.wav`;
  execFileSync("ffmpeg", ["-v", "error", "-nostdin", "-y", "-i", file, "-af", `atrim=${pace.startMs / 1000}:${pace.endMs / 1000},asetpts=PTS-STARTPTS` +
    (pace.tempo < 1 ? `,atempo=${pace.tempo}` : ""), "-c:a", "pcm_s16le", paced], { stdio: ["ignore", "ignore", "pipe"] });
  renameSync(paced, file);
}

/** `previous` is the folder of the reel already on disk, whose clips may be reused. */
export async function voiceSteps(
  steps: readonly TranscriptStep[], audioDir: string, adapter: Voice, previous?: string,
): Promise<{ voice: Voice["voice"]; steps: TranscriptStep[]; voiced: number; reused: number }> {
  mkdirSync(audioDir, { recursive: true });
  const staging = mkdtempSync(join(audioDir, ".pending-"));
  try {
    const jobs = steps.flatMap((step) => {
      const text = normalize(step.comment);
      return text ? [{ index: step.index, text, file: join(staging, `${String(step.index).padStart(3, "0")}.wav`) }] : [];
    });
    const cached = previousClips(previous, adapter.voice);
    const fresh = jobs.filter((job) => {
      const clip = cached.get(job.text);
      if (clip) copyFileSync(clip, job.file);
      return !clip;
    });
    if (fresh.length) await adapter.synthesize(fresh);
    for (const job of jobs) {
      clipMetadata(job, audioDir); // throws for a clip that isn't one
      paceClip(job);
    }
    const audio = new Map(jobs.map((job) => [job.index, clipMetadata(job, audioDir)]));
    for (const entry of readdirSync(audioDir, { withFileTypes: true })) {
      if (entry.isFile() && /^\d{3,}\.wav$/.test(entry.name)) rmSync(join(audioDir, entry.name));
    }
    for (const job of jobs) renameSync(job.file, join(audioDir, basename(job.file)));
    return { voice: adapter.voice, voiced: fresh.length, reused: jobs.length - fresh.length,
      steps: steps.map(({ audio: _, ...step }) => {
        const clip = audio.get(step.index);
        return clip ? { ...step, audio: clip } : step;
      }) };
  } finally {
    rmSync(staging, { recursive: true, force: true });
  }
}
