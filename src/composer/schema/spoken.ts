// What a voice sent back for one comment (GH-196 decision 001): `<step>.audio` as it came, and `<step>.json` saying what
// it speaks and how to read it.
import { type Errors, isObject, nonNegative, text } from "./check.ts";
import type { Transcript } from "./transcript.ts";

/** A self-describing file (WAV, MP3), or headerless 16-bit mono PCM at `pcmRate`. */
export interface SpokenAudio { bytes: Buffer; pcmRate?: number }

export interface Spoken {
  version: 1;
  /** The comment, normalized. */
  text: string;
  voice: NonNullable<Transcript["voice"]>;
  pcmRate?: number;
}

export function validateSpoken(value: unknown): Errors {
  if (!isObject(value)) return ["must be an object"];
  if (value.version !== 1) return ["version must be 1"];
  const errors: Errors = [];
  text(errors, "", value, "text");
  if (!isObject(value.voice)) errors.push("voice must be an object");
  else {
    for (const key of ["adapter", "voice", "language"]) text(errors, "voice.", value.voice, key);
    nonNegative(errors, "voice.", value.voice, "seed");
  }
  if (value.pcmRate !== undefined) nonNegative(errors, "", value, "pcmRate");
  return errors;
}
