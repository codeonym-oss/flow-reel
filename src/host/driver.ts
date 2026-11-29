// Drives a run to its end: asks the state machine what comes next, does it, and records what happened in the journal. It
// is the only thing that writes the journal (epic GH-107 decision 031).
import type { Entry } from "../run/journal.ts";
import type { Input } from "../composer/input.ts";
import { type RunEvent, type RunState, isEnded, todo } from "../run/machine.ts";
import { limitMs, overLimit } from "../workspace/limits.ts";
import { type Phase, RESULTS, type ResultPhase } from "../run/phases.ts";
import type { Steering } from "../container/protocol.ts";
import type { Gates, PhaseHooks } from "./container.ts";
import { type Journal, openJournal } from "./journal.ts";
import { resultProblem } from "./results.ts";
import type { Run } from "./run-folder.ts";

/** What a client can ask of a run. */
export type Control = Extract<RunEvent, { type: "hold" | "step" | "release" | "cancel" }>;

/** Where publishing left the reel, and the newer run whose reel is in its place, when one is. */
export interface Published { reel: string; newer?: number }

export interface Work {
  /** Runs one phase whose inputs are ready, and keeps its result; rejects when it fails or `signal` aborts it. */
  phase(phase: Phase, hooks: PhaseHooks): Promise<Published | void>;
  /** Waits for the run's turn to do a phase, when it needs one; returns what ends the turn. */
  turn?(phase: Phase, behind: (run: string) => void, signal: AbortSignal): Promise<(() => void) | undefined>;
  /** A line for the run's log. */
  log(line: string): void;
  /** Everything added to the journal, and the state it led to. */
  added?(entry: Entry, state: RunState): void;
}

export interface Driver {
  /** Passes a client's request on to the run; throws when the run can't take it. */
  control(event: Control): void;
  /** Its controlling client is gone: a held run waits `limits.away` more at most, and a hold not reached yet is let go. */
  away(): void;
  /** A person's input reaches the script's screen, while the run is held before a step (GH-223 decision 001); throws
   * otherwise. */
  input(input: Input): void;
  /** The state the run ended in. */
  ended: Promise<RunState>;
}

const hasResult = (phase: Phase): phase is ResultPhase => (RESULTS as readonly Phase[]).includes(phase);

/** Drives the run from where its journal says it is; one that ended goes on, if it can. */
export function drive(run: Run, work: Work): Driver {
  const journal: Journal = openJournal(run.dir, undefined, run.request.kind);
  if (isEnded(journal.state)) journal.append({ type: "resumed" });
  const cancelled = new AbortController();
  const { limits } = run.request;
  let wake = () => {};
  // While a phase runs a script: what reaches its container, the phase's end, and its limit going on (GH-222).
  let steer: ((input: Steering) => void) | undefined;
  let endPhase: ((reason: Error) => void) | undefined;
  let goOn: (() => void) | undefined;
  // A held run waits for a person until its time runs out, then is stopped (GH-221 decision 002).
  let waiting: ReturnType<typeof setTimeout> | undefined;
  const waitFor = (until: string) => {
    clearTimeout(waiting);
    waiting = setTimeout(() => {
      if (journal.state.state !== "held") return;
      append({ type: "stopped", reason: "nobody came" });
      endPhase?.(new Error("nobody came"));
      wake();
    }, Math.max(0, Date.parse(until) - Date.now()));
  };
  const minutesFromNow = (minutes: number) => new Date(Date.now() + minutes * 60_000).toISOString();
  // Only a compose publishes a reel; another kind ends with none.
  let reel: Published | undefined = run.request.kind ? undefined : { reel: run.request.reel };
  const append = (event: RunEvent) => {
    const entry = journal.append(event);
    work.added?.(entry, journal.state);
  };

  async function runPhase(phase: Phase): Promise<void> {
    // A run that goes on keeps the results that still hold.
    if (hasResult(phase) && await resultProblem(run.dir, phase) === undefined) return append({ type: "phase-finished", phase, reused: true });
    let endTurn: (() => void) | undefined;
    try { endTurn = await work.turn?.(phase, (behind) => append({ type: "waiting", phase, behind }), cancelled.signal); }
    catch (error) {
      // Cancelled while it waited.
      if (journal.state.cancelling) return;
      throw error;
    }
    try { if (todo(journal.state).do === "phase") await doPhase(phase); }
    finally { endTurn?.(); }
  }

  async function doPhase(phase: Phase): Promise<void> {
    append({ type: "phase-started", phase });
    const over = new AbortController();
    const ended = new AbortController();
    endPhase = (reason) => ended.abort(reason);
    // The limit doesn't count while the run is held inside the phase (GH-222 decision 002).
    let left = limitMs(limits, phase);
    let since = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const count = () => {
      if (left === undefined) return;
      since = Date.now();
      timer = setTimeout(() => over.abort(new Error(overLimit(limits, phase))), left);
    };
    count();
    goOn = () => { if (timer === undefined) count(); };
    const gates: Gates = {
      attach(send) {
        steer = send;
        if (journal.state.holding) send("hold");
        return () => { steer = undefined; };
      },
      held(step) {
        // A release crossed it: the container has the release too, and goes on.
        if (!journal.state.holding) return;
        clearTimeout(timer);
        timer = undefined;
        if (left !== undefined) left -= Date.now() - since;
        const until = minutesFromNow(limits.held);
        append({ type: "held", gate: { before: "step", step }, until });
        waitFor(until);
      },
    };
    try {
      const done = await work.phase(phase, { signal: AbortSignal.any([cancelled.signal, over.signal, ended.signal]), log: work.log,
        report: (what) => append({ type: "progress", phase, what }), gates });
      if (done) reel = done;
    } catch (error) {
      if (journal.state.cancelling) return append({ type: "cancelled" });
      // Stopped while it was held: nobody came.
      if (isEnded(journal.state)) return;
      work.log(String((error as Error).stack ?? error));
      return append({ type: "failed", phase, message: (error as Error).message });
    } finally { clearTimeout(timer); endPhase = undefined; goOn = undefined; }
    append({ type: "phase-finished", phase });
  }

  async function toTheEnd(): Promise<RunState> {
    try {
      while (!isEnded(journal.state)) {
        const next = todo(journal.state);
        switch (next.do) {
          case "phase": await runPhase(next.phase); break;
          case "hold": {
            const until = minutesFromNow(limits.held);
            append({ type: "held", gate: next.gate, until });
            waitFor(until);
            break;
          }
          case "cancel": append({ type: "cancelled" }); break;
          case "finish": append({ type: "done", ...reel }); break;
          case "wait": await new Promise<void>((resolve) => { wake = resolve; }); break;
        }
      }
      return journal.state;
    } finally { clearTimeout(waiting); journal.close(); }
  }

  return {
    control(event) {
      const atStep = journal.state.held?.gate.before === "step";
      append(event);
      if (event.type === "hold" || (event.type === "release" && !atStep)) steer?.(event.type);
      if (event.type === "step" || event.type === "release") {
        clearTimeout(waiting);
        if (atStep) { steer?.(event.type); goOn?.(); }
      }
      if (event.type === "cancel") cancelled.abort(new Error("the run was cancelled"));
      wake();
    },
    away() {
      const { state, held, holding } = journal.state;
      if (state === "held" && held) {
        const until = minutesFromNow(limits.away);
        if (until < held.until) { append({ type: "away", until }); waitFor(until); }
      } else if (holding) { append({ type: "release" }); steer?.("release"); }
      wake();
    },
    input(input) {
      if (journal.state.held?.gate.before !== "step" || !steer) throw new Error("it isn't held before a step");
      steer(`input ${JSON.stringify(input)}`);
    },
    ended: toTheEnd(),
  };
}
