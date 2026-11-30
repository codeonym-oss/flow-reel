// A run's phases, in order, and what each one's result was made from (epic GH-107 decision 031, GH-108 decision 015).
// Pure: no Node, Docker, SQL or ffmpeg here.

/** A compose makes a reel; a check replays the script's steps in the app and publishes nothing (GH-167 decision 001); a
 * gif makes a GIF of the reel beside it (GH-187 decision 001); a vertical or a square makes that shape of it (GH-294). */
export type Kind = "compose" | "check" | "gif" | "vertical" | "square";
/** A run that isn't a compose says its kind; a compose says nothing. */
export type OtherKind = Exclude<Kind, "compose">;

/** A compose's phases, in order. */
export const PHASES = ["record", "voice", "plan", "render", "publish"] as const;
/** A check's only phase. */
export const CHECK = "check";
/** A gif's only phase. */
export const GIF = "gif";
/** A vertical's or a square's only phase. */
export const REFRAME = "reframe";
export type Phase = typeof PHASES[number] | typeof CHECK | typeof GIF | typeof REFRAME;

const OF: Record<Kind, readonly Phase[]> = { compose: PHASES, check: [CHECK], gif: [GIF], vertical: [REFRAME], square: [REFRAME] };

/** A kind of run's phases, in order. */
export const phasesOf = (kind: Kind = "compose"): readonly Phase[] => OF[kind];

/** The phases whose result is a folder of the run; publishing puts the reel in the project instead. */
export const RESULTS = ["record", "voice", "plan", "render", "check", "gif", "reframe"] as const;
export type ResultPhase = typeof RESULTS[number];

/** The earlier results each phase reads. */
export const INPUTS: Record<Phase, readonly ResultPhase[]> = {
  record: [],
  voice: ["record"],
  plan: ["record", "voice"],
  render: ["record", "voice", "plan"],
  publish: ["record", "voice", "plan", "render"],
  check: [],
  gif: [],
  reframe: [],
};
