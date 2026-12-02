// The reel cache (GH-33 decision 002), which the run's process and the composer container both apply: a comment the
// reel before voiced the same way reuses its clip, and one a voice already answered for this run (GH-196 decision 001)
// isn't asked again.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { isAbsolute, join, relative, resolve } from "node:path";
import type { Voice } from "./ports.ts";
import { spokenFiles } from "./schema/files.ts";
import { type Spoken, validateSpoken } from "./schema/spoken.ts";
import { type Transcript, type TranscriptStep, validateTranscript } from "./schema/transcript.ts";

export const normalize = (comment: string | undefined) => (comment ?? "").replace(/\s+/g, " ").trim();
export const sha256 = (bytes: Buffer) => createHash("sha256").update(bytes).digest("hex");
const sameVoice = (a: Voice["voice"], b: Voice["voice"]) =>
  (["adapter", "voice", "seed", "language"] as const).every((key) => a[key] === b[key]);

/**
 * The previous reel's clips by normalized comment, when that reel was voiced with the same voice settings. Only a clip
 * whose bytes still match the hash its transcript recorded is offered; an unreadable reel offers none.
 */
export function previousClips(previous: string | undefined, voice: Voice["voice"]): Map<string, string> {
  const clips = new Map<string, string>();
  if (!previous) return clips;
  let transcript: unknown;
  try { transcript = JSON.parse(readFileSync(join(previous, "transcript.json"), "utf8")); } catch { return clips; }
  if (validateTranscript(transcript).length) return clips;
  const old = (transcript as Transcript).voice;
  if (!old || !sameVoice(old, voice)) return clips;
  for (const step of (transcript as Transcript).steps) {
    const text = normalize(step.comment);
    if (!step.audio || !text || clips.has(text)) continue;
    const file = resolve(previous, step.audio.file);
    const inside = relative(previous, file);
    if (!inside || inside.startsWith("..") || isAbsolute(inside)) continue;
    let bytes: Buffer;
    try { bytes = readFileSync(file); } catch { continue; }
    if (sha256(bytes) === step.audio.sha256) clips.set(text, file);
  }
  return clips;
}

/** The comments to voice, by step, and those the previous reel's clips don't cover. */
export function toVoice(steps: readonly TranscriptStep[], voice: Voice["voice"], previous?: string): { index: number; text: string }[] {
  const cached = previousClips(previous, voice);
  return steps.flatMap((step) => {
    const text = normalize(step.comment);
    return text && !cached.has(text) ? [{ index: step.index, text }] : [];
  });
}

/** The answer saved for this step, when it speaks this text in this voice. */
export function savedAnswer(dir: string, index: number, text: string, voice: Voice["voice"]): Spoken | undefined {
  try {
    const about = JSON.parse(readFileSync(join(dir, spokenFiles(index).about), "utf8")) as Spoken;
    return !validateSpoken(about).length && about.text === text && sameVoice(about.voice, voice) ? about : undefined;
  } catch { return undefined; }
}
