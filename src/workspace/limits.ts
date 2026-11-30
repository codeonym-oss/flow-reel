// How long a phase may take (GH-118): the ones that can hang, because they wait for an app, a provider or ffmpeg. And how
// long a held run waits for a person (GH-221): `held` once held, `away` once its controlling client is gone.
import type { Phase } from "../run/phases.ts";

export const LIMITED = ["record", "voice", "render"] as const;
export type LimitedPhase = typeof LIMITED[number];

export const LIMITS = [...LIMITED, "held", "away"] as const;
export type Limit = typeof LIMITS[number];

/** Minutes. */
export type Limits = Record<Limit, number>;

/** A day: more is no limit, and a timer can only count so far. */
export const LONGEST = 1440;

export const DEFAULT_LIMITS: Limits = { record: 60, voice: 60, render: 120, held: 15, away: 5 };

/** How many finished runs of a script keep their heavy files. */
export const DEFAULT_KEEP_RUNS = 5;

const DOING: Record<LimitedPhase, string> = { record: "recording", voice: "voicing", render: "rendering" };

/** The limit a phase keeps: a check replays the script as a recording does, so it keeps the recording's (GH-168 decision
 * 002); a gif works on the video as a render does, so it keeps the render's. */
export const limitedAs = (phase: Phase): LimitedPhase | undefined =>
  phase === "check" ? "record" : phase === "gif" || phase === "reframe" ? "render" : (LIMITED as readonly Phase[]).includes(phase) ? phase as LimitedPhase : undefined;

export const limitMs = (limits: Limits, phase: Phase): number | undefined => {
  const as = limitedAs(phase);
  return as === undefined ? undefined : limits[as] * 60_000;
};

export const overLimit = (limits: Limits, phase: Phase): string => {
  const as = limitedAs(phase)!;
  return `${phase === "check" ? "checking" : phase === "gif" ? "making the GIF" : phase === "reframe" ? "making the reel's new shape" : DOING[as]} took longer than its limit of ${limits[as]} minutes (limits.${as} in flow-reel.json)`;
};
