// What a run is doing, as the person or the program watching it reads it: one line per thing that happened, and on a
// terminal a last line that counts the time.
import type { PhaseProgress } from "../composer/progress.ts";
import type { Entry } from "../run/journal.ts";
import type { Phase } from "../run/phases.ts";

export interface View {
  show(entry: Entry): void;
  /** Says something that isn't the run's. */
  say(message: string): void;
  /** Nothing more will be shown. */
  end(): void;
}

const DOING: Record<Phase, string> = { record: "recording", voice: "voicing", plan: "planning", render: "rendering", publish: "publishing", check: "checking", gif: "making the GIF", reframe: "making the reel's new shape" };

const clock = (iso: string) => new Date(iso).toTimeString().slice(0, 5);

/** What an entry says to a person, or undefined when it says nothing. */
export function lineFor(entry: Entry): string | undefined {
  switch (entry.type) {
    case "waiting": return `waiting for ${entry.behind} before ${DOING[entry.phase]}`;
    case "phase-started": return DOING[entry.phase];
    case "phase-finished": return entry.reused ? `${DOING[entry.phase]}: already done` : undefined;
    case "progress": return lineForProgress(entry.what as PhaseProgress);
    // Who holds a run and since when (story GH-110's rules); the line's time is the entry's.
    case "hold": return `${entry.by} asked to hold it at its next gate`;
    case "held": {
      const where = entry.interrupt ? `in step ${entry.gate.before === "step" ? entry.gate.step + 1 : ""}: ${entry.interrupt.message}`
        : entry.gate.before === "phase" ? `before ${DOING[entry.gate.phase]}` : `before step ${entry.gate.step + 1}`;
      return `held ${where} since ${clock(entry.at)}, ${entry.until ? `until ${clock(entry.until)} at most` : "until someone comes"}`;
    }
    case "stepped-in": return `someone uses its screen: it waits until ${clock(entry.until)} at most`;
    case "away": return `its controlling client is gone: it stops at ${clock(entry.until)} unless someone lets it go on`;
    case "step": return "let go on to its next gate";
    case "release": return "let go on";
    default: return undefined;
  }
}

function lineForProgress(what: PhaseProgress): string | undefined {
  switch (what.type) {
    case "step": return `  step ${what.index + 1}${what.comment ? `: ${what.comment.replace(/\s+/g, " ")}` : ""}`;
    case "voiced": return what.spoken + what.reused ? `voiced ${what.spoken} of ${what.spoken + what.reused} comments (${what.reused} reused)` : undefined;
    case "drawing": return `  drawing the ${what.what}`;
  }
}

/** One line per thing that happened, for a file, a pipe or CI. */
export const plainView = (write: (text: string) => void = (text) => { process.stderr.write(text); }): View => ({
  show(entry) {
    const line = lineFor(entry);
    if (line !== undefined) write(`flow-reel: ${line}\n`);
  },
  say(message) { write(`flow-reel: ${message}\n`); },
  end() {},
});

const CLEAR = "\r\x1b[2K";

/** Like `plainView`, with a last line that says how long the phase has taken. */
export function liveView(terminal: { write(text: string): unknown; columns?: number }, now: () => number = Date.now): View {
  let doing: { what: string; since: number } | undefined;
  const status = () => {
    if (doing) terminal.write(`${CLEAR}${`${doing.what}, ${Math.round((now() - doing.since) / 1000)} s`.slice(0, (terminal.columns ?? 80) - 1)}`);
  };
  const timer = setInterval(status, 1000);
  timer.unref();
  return {
    show(entry) {
      const line = lineFor(entry);
      if (line !== undefined) terminal.write(`${doing ? CLEAR : ""}flow-reel: ${line}\n`);
      if (entry.type === "phase-started") doing = { what: DOING[entry.phase], since: Date.parse(entry.at) };
      else if (entry.type === "waiting") doing = { what: `waiting for ${entry.behind}`, since: doing?.since ?? Date.parse(entry.at) };
      else if (entry.type !== "progress") { if (doing) terminal.write(CLEAR); doing = undefined; }
      status();
    },
    say(message) {
      terminal.write(`${doing ? CLEAR : ""}flow-reel: ${message}\n`);
      status();
    },
    end() {
      clearInterval(timer);
      if (doing) terminal.write(CLEAR);
      doing = undefined;
    },
  };
}

/** The journal's entries as JSON lines on the output, each with the run it belongs to. */
export const jsonView = (run: string, write: (text: string) => void = (text) => { process.stdout.write(text); }): View => ({
  show(entry) { write(`${JSON.stringify({ run, ...entry })}\n`); },
  say(message) { process.stderr.write(`flow-reel: ${message}\n`); },
  end() {},
});

/** Nothing: the exit code says it all. */
export const silentView: View = { show() {}, say() {}, end() {} };
