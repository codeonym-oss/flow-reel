import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { drive, type Work } from "../../src/host/driver.ts";
import { holds } from "../../src/composer/holds.ts";
import type { Question } from "../../src/composer/interrupt.ts";
import { JOURNAL_FILE, openJournal, readJournal } from "../../src/host/journal.ts";
import type { Run } from "../../src/host/run-folder.ts";
import { whatNext } from "../../src/host/resume.ts";
import { replay } from "../../src/run/journal.ts";
import type { RunState } from "../../src/run/machine.ts";
import { PHASES, type Phase } from "../../src/run/phases.ts";
import { doPhase, folder, project, startRun } from "./runs.ts";

const working = (run: Run, work: Partial<Work> = {}): Work => ({ phase: (phase) => doPhase(run, phase), log() {}, ...work });
const types = (run: Run) => readJournal(run.dir).map((entry) => "phase" in entry && entry.phase ? `${entry.type} ${entry.phase}` : entry.type);
const read = (run: Run) => replay(readJournal(run.dir));

describe("a run's journal", () => {
  it("starts when the run's process does", async () => {
    const run = await startRun(folder());
    expect(readJournal(run.dir)).toEqual([]);
    openJournal(run.dir, () => new Date("2026-11-25T10:00:00Z")).close();
    expect(readJournal(run.dir)).toEqual([{ v: 1, at: "2026-11-25T10:00:00.000Z", type: "created" }]);
    expect(read(run)).toMatchObject({ state: "queued", finished: [] });
  });

  it("keeps events, and refuses one that can't happen without writing it", async () => {
    const run = await startRun(folder());
    const journal = openJournal(run.dir, () => new Date("2026-11-25T10:00:00Z"));
    journal.append({ type: "phase-started", phase: "record" });
    expect(() => journal.append({ type: "phase-finished", phase: "voice" })).toThrow("it isn't in its voice phase");
    journal.append({ type: "progress", phase: "record", what: { type: "step", index: 0, comment: "Voilà, é" } });
    journal.append({ type: "phase-finished", phase: "record" });
    journal.close();
    expect(types(run)).toEqual(["created", "phase-started record", "progress record", "phase-finished record"]);
    expect(readJournal(run.dir)[1].at).toBe("2026-11-25T10:00:00.000Z");
    expect(read(run)).toEqual(journal.state);
  });

  it("drops a line that was cut short, even inside a character, and goes on after it", async () => {
    const run = await startRun(folder());
    const journal = openJournal(run.dir);
    journal.append({ type: "phase-started", phase: "record" });
    journal.append({ type: "progress", phase: "record", what: { type: "step", index: 0, comment: "é" } });
    journal.close();
    const file = join(run.dir, JOURNAL_FILE);
    const cut = Buffer.from('{"v":1,"type":"progress","what":{"comment":"é');
    appendFileSync(file, cut.subarray(0, cut.length - 1));
    expect(types(run)).toEqual(["created", "phase-started record", "progress record"]);
    const again = openJournal(run.dir);
    again.append({ type: "phase-finished", phase: "record" });
    again.close();
    expect(types(run)).toEqual(["created", "phase-started record", "progress record", "phase-finished record"]);
  });

  it("isn't opened when it is damaged before its end", async () => {
    const run = await startRun(folder());
    writeFileSync(join(run.dir, JOURNAL_FILE), "not json\n");
    expect(() => openJournal(run.dir)).toThrow("the journal's line 1 isn't JSON");
  });
});

describe("driving a run", () => {
  it("does each phase in order, and the journal leads to the state it held", async () => {
    const run = await startRun(folder());
    const did: Phase[] = [];
    const states: RunState[] = [];
    const end = await drive(run, working(run, {
      async phase(phase, hooks) {
        did.push(phase);
        if (phase === "record") hooks.report({ type: "step", index: 0, comment: "Hello" });
        await doPhase(run, phase);
      },
      added: (_, state) => states.push(state),
    })).ended;
    expect(did).toEqual([...PHASES]);
    expect(end).toMatchObject({ state: "done", finished: [...PHASES], reel: { path: run.request.reel } });
    expect(types(run)).toEqual(["created", "phase-started record", "progress record", "phase-finished record",
      ...PHASES.slice(1).flatMap((phase) => [`phase-started ${phase}`, `phase-finished ${phase}`]), "done"]);
    expect(read(run)).toEqual(end);
    // At every moment, reading the journal gives the state the driver held.
    const entries = readJournal(run.dir);
    expect(states).toEqual(entries.slice(1).map((_, i) => replay(entries.slice(0, i + 2))));
  });

  it("checks a script in one phase, and ends done with no reel (GH-168)", async () => {
    const run = await startRun(folder(), project(), "check");
    expect(run.request.kind).toBe("check");
    const did: Phase[] = [];
    const end = await drive(run, working(run, { async phase(phase, hooks) {
      did.push(phase);
      hooks.report({ type: "step", index: 0, comment: "Hello" });
      await doPhase(run, phase);
    } })).ended;
    expect(did).toEqual(["check"]);
    expect(end).toEqual({ state: "done", kind: "check", finished: ["check"], holding: false, cancelling: false });
    expect(readJournal(run.dir)[0]).toMatchObject({ type: "created", kind: "check" });
    expect(types(run)).toEqual(["created", "phase-started check", "progress check", "phase-finished check", "done"]);
  });

  it("makes a GIF in one phase, ends done with no reel, and makes it again once it fails (GH-187)", async () => {
    const run = await startRun(folder(), project(), "gif");
    const failed = await drive(run, working(run, { phase: async () => { throw new Error("too long"); } })).ended;
    expect(await whatNext(run, failed)).toEqual({ resume: "gif" });
    const end = await drive(run, working(run)).ended;
    expect(end).toEqual({ state: "done", kind: "gif", finished: ["gif"], holding: false, cancelling: false });
  });

  it("makes a vertical or square reel in one phase, and makes it again once it fails (GH-294)", async () => {
    for (const kind of ["vertical", "square"] as const) {
      const run = await startRun(folder(), project(), kind);
      const failed = await drive(run, working(run, { phase: async () => { throw new Error("no reel"); } })).ended;
      expect(await whatNext(run, failed)).toEqual({ resume: "reframe" });
      const end = await drive(run, working(run)).ended;
      expect(end).toEqual({ state: "done", kind, finished: ["reframe"], holding: false, cancelling: false });
    }
  });

  it("lets a failed check go on only by checking again", async () => {
    const run = await startRun(folder(), project(), "check");
    const end = await drive(run, working(run, { phase: async () => { throw new Error("no button Save view"); } })).ended;
    expect(end).toMatchObject({ state: "failed", kind: "check", ended: { phase: "check", message: "no button Save view" } });
    expect(await whatNext(run, end)).toEqual({ resume: "check" });
    const again = await drive(run, working(run)).ended;
    expect(again).toMatchObject({ state: "done", kind: "check", finished: ["check"] });
  });

  it("ends failed, with the phase and what went wrong, and logs where", async () => {
    const run = await startRun(folder());
    const log: string[] = [];
    const end = await drive(run, working(run, { log: (line) => log.push(line),
      async phase(phase) { if (phase === "voice") throw new Error("no such speaker"); await doPhase(run, phase); } })).ended;
    expect(end).toMatchObject({ state: "failed", finished: ["record"], ended: { phase: "voice", message: "no such speaker" } });
    expect(read(run)).toEqual(end);
    expect(log.join("\n")).toContain("driver.test.ts");
  });

  it("is cancelled during a phase: the phase is ended first", async () => {
    const run = await startRun(folder());
    let ended = false;
    const driver = drive(run, working(run, { phase: (_, { signal }) => new Promise((_resolve, reject) => {
      signal!.addEventListener("abort", () => setTimeout(() => { ended = true; reject(signal!.reason as Error); }, 20));
      setTimeout(() => driver.control({ type: "cancel" }), 5);
    }) }));
    expect(await driver.ended).toMatchObject({ state: "cancelled", ended: { phase: "record" } });
    expect(ended).toBe(true);
    expect(types(run)).toEqual(["created", "phase-started record", "cancel", "cancelled"]);
    expect(() => driver.control({ type: "cancel" })).toThrow("it has ended");
  });

  it("is done when it is cancelled after its reel is in place", async () => {
    const run = await startRun(folder());
    const driver = drive(run, working(run, { async phase(phase) {
      await doPhase(run, phase);
      if (phase === "publish") driver.control({ type: "cancel" });
    } }));
    expect(await driver.ended).toMatchObject({ state: "done" });
  });

  it("holds before a phase when asked, steps to the next gate, and goes on when released", async () => {
    const run = await startRun(folder());
    const gates: string[] = [];
    const driver = drive(run, working(run, {
      async phase(phase) { if (phase === "record") driver.control({ type: "hold", by: "the studio" }); await doPhase(run, phase); },
      added(entry) {
        if (entry.type !== "held") return;
        gates.push(entry.gate.before === "phase" ? entry.gate.phase : "step");
        setTimeout(() => driver.control({ type: entry.gate.before === "phase" && entry.gate.phase === "voice" ? "step" : "release" }), 5);
      },
    }));
    expect(await driver.ended).toMatchObject({ state: "done" });
    expect(gates).toEqual(["voice", "plan"]);
  });

  it("stops a held run nobody comes to, after limits.held (GH-221)", async () => {
    const run = await startRun(folder());
    run.request.limits = { ...run.request.limits, held: 0.001 };
    const driver = drive(run, working(run, { async phase(phase) { if (phase === "record") driver.control({ type: "hold", by: "the studio" }); await doPhase(run, phase); } }));
    expect(await driver.ended).toMatchObject({ state: "stopped", finished: ["record"], ended: { message: "nobody came" } });
    expect(readJournal(run.dir).find((entry) => entry.type === "held")).toMatchObject({ until: expect.any(String) });
  });

  it("stops a held run limits.away after its controlling client is gone, and lets go a hold not reached yet (GH-221)", async () => {
    const run = await startRun(folder());
    run.request.limits = { ...run.request.limits, away: 0.001 };
    const driver = drive(run, working(run, {
      async phase(phase) { if (phase === "record") driver.control({ type: "hold", by: "the studio" }); await doPhase(run, phase); },
      added(entry) { if (entry.type === "held") setTimeout(() => driver.away(), 5); },
    }));
    expect(await driver.ended).toMatchObject({ state: "stopped", ended: { message: "nobody came" } });
    expect(types(run)).toContain("away");

    const other = await startRun(folder());
    const going = drive(other, working(other, { async phase(phase) {
      if (phase === "record") { going.control({ type: "hold", by: "the studio" }); going.away(); }
      await doPhase(other, phase);
    } }));
    expect(await going.ended).toMatchObject({ state: "done" });
    expect(types(other)).not.toContain("held");
  });

  describe("held while it records (GH-222)", () => {
    /** A recording of three steps, which its container holds before as the driver says. */
    const recording = (run: Run, passed: number[], hold?: () => void): Work["phase"] => async (phase, { gates, signal }) => {
      if (phase !== "record") return doPhase(run, phase);
      const held = holds({ held: (step) => gates!.held(step) });
      const detach = gates!.attach((input) => held.input(input));
      try {
        hold?.();
        for (let step = 0; step < 3; step++) {
          await Promise.race([held.before(step), new Promise((_, reject) => signal!.addEventListener("abort", () => reject(signal!.reason as Error)))]);
          passed.push(step);
        }
      } finally { detach(); }
      await doPhase(run, phase);
    };

    it("holds before a step, steps to the next and goes on, and its limit doesn't count meanwhile", async () => {
      const run = await startRun(folder());
      run.request.limits = { ...run.request.limits, record: 0.002 };
      const passed: number[] = [];
      const gates: unknown[] = [];
      const driver: ReturnType<typeof drive> = drive(run, working(run, {
        phase: recording(run, passed, () => driver.control({ type: "hold", by: "the studio" })),
        added(entry) {
          if (entry.type !== "held") return;
          gates.push(entry.gate);
          setTimeout(() => driver.control({ type: gates.length === 1 ? "step" : "release" }), 300);
        },
      }));
      expect(await driver.ended).toMatchObject({ state: "done" });
      expect(gates).toEqual([{ before: "step", step: 0 }, { before: "step", step: 1 }]);
      expect(passed).toEqual([0, 1, 2]);
    });

    it("stops a run held before a step that nobody comes to, and ends its phase", async () => {
      const run = await startRun(folder());
      run.request.limits = { ...run.request.limits, held: 0.001 };
      const passed: number[] = [];
      const driver: ReturnType<typeof drive> = drive(run, working(run, { phase: recording(run, passed, () => driver.control({ type: "hold", by: "the studio" })) }));
      expect(await driver.ended).toMatchObject({ state: "stopped", ended: { phase: "record", message: "nobody came" } });
      expect(passed).toEqual([]);
    });

    it("lets go a hold released before its step, whatever crosses it", async () => {
      const run = await startRun(folder());
      const passed: number[] = [];
      const driver: ReturnType<typeof drive> = drive(run, working(run, { phase: recording(run, passed, () => {
        driver.control({ type: "hold", by: "the studio" });
        driver.control({ type: "release" });
      }) }));
      expect(await driver.ended).toMatchObject({ state: "done" });
      expect(passed).toEqual([0, 1, 2]);
      expect(types(run)).not.toContain("held");
    });

    it("passes a person's input to its container only while held before a step, and writes none of it (GH-223)", async () => {
      const run = await startRun(folder());
      const said: string[] = [];
      const refused: string[] = [];
      const phase = recording(run, [], () => {
        try { driver.input({ type: "key", key: "x" }); } catch (error) { refused.push((error as Error).message); }
        driver.control({ type: "hold", by: "the studio" });
      });
      const driver: ReturnType<typeof drive> = drive(run, working(run, {
        phase: (name, hooks) => phase(name, { ...hooks, gates: hooks.gates && { ...hooks.gates,
          attach: (send) => hooks.gates!.attach((input) => { said.push(input); send(input); }) } }),
        added(entry) {
          if (entry.type !== "held") return;
          driver.input({ type: "paste", text: "hunter2" });
          setTimeout(() => driver.control({ type: "release" }), 50);
        },
      }));
      expect(await driver.ended).toMatchObject({ state: "done" });
      expect(refused).toEqual(["it isn't held before a step"]);
      expect(said).toEqual(["hold", 'input {"type":"paste","text":"hunter2"}', "release"]);
      expect(readFileSync(join(run.dir, JOURNAL_FILE), "utf8")).not.toContain("hunter2");
    });
  });

  describe("an interrupt (GH-224)", () => {
    /** A recording whose script asks `question` once, and keeps what it was answered. */
    const asking = (run: Run, question: Partial<Question>, got: unknown[], appeared?: () => Promise<boolean>): Work["phase"] =>
      async (phase, { gates, signal }) => {
        if (phase !== "record") return doPhase(run, phase);
        const held = holds({ held: (step) => gates!.held(step), asked: (q) => gates!.asked(q), resolved: () => gates!.resolved() });
        const detach = gates!.attach((input) => held.input(input));
        try {
          got.push(await Promise.race([held.ask({ step: 0, message: "Log in", autoResolve: false, ...question }, undefined, appeared),
            new Promise((_, reject) => signal!.addEventListener("abort", () => reject(signal!.reason as Error)))]));
        } finally { detach(); }
        await doPhase(run, phase);
      };

    it("holds the run with its message, for nobody, until it is answered; the value isn't written", async () => {
      const run = await startRun(folder());
      const got: unknown[] = [];
      const refused: string[] = [];
      const driver: ReturnType<typeof drive> = drive(run, working(run, {
        phase: asking(run, { input: "secret" }, got),
        added(entry) {
          if (entry.type !== "held") return;
          expect(entry).toMatchObject({ gate: { before: "step", step: 0 }, interrupt: { message: "Log in", input: "secret" } });
          for (const wrong of [() => driver.control({ type: "release" }), () => driver.answer()]) {
            try { wrong(); } catch (error) { refused.push((error as Error).message); }
          }
          driver.answer("hunter2");
        },
      }));
      expect(await driver.ended).toMatchObject({ state: "done" });
      expect(got).toEqual(["hunter2"]);
      expect(refused).toEqual(["it asks for an answer: Continue", "it waits for a value"]);
      expect(readFileSync(join(run.dir, JOURNAL_FILE), "utf8")).not.toContain("hunter2");
    });

    it("goes on by itself after its timeout with autoResolve, and stops the run without", async () => {
      const resolved = await startRun(folder());
      const got: unknown[] = [];
      expect(await drive(resolved, working(resolved, { phase: asking(resolved, { timeout: 50, autoResolve: true }, got) })).ended)
        .toMatchObject({ state: "done" });
      expect(got).toEqual([undefined]);
      const stopped = await startRun(folder());
      expect(await drive(stopped, working(stopped, { phase: asking(stopped, { timeout: 50 }, []) })).ended)
        .toMatchObject({ state: "stopped", ended: { phase: "record", message: "nobody came" } });
    });

    it("ends when the element it waits for appears", async () => {
      const run = await startRun(folder());
      let there = false;
      const got: unknown[] = [];
      const driver = drive(run, working(run, { phase: asking(run, {}, got, async () => there), added(entry) { if (entry.type === "held") there = true; } }));
      expect(await driver.ended).toMatchObject({ state: "done" });
      expect(got).toEqual([undefined]);
    });

    it("stops counting down once a person uses the screen", async () => {
      const run = await startRun(folder());
      let heldAt: number | undefined;
      let answeredAt: number | undefined;
      const driver: ReturnType<typeof drive> = drive(run, working(run, {
        phase: asking(run, { timeout: 100, autoResolve: true }, []),
        added(entry) {
          if (entry.type === "held") { heldAt = Date.now(); driver.input({ type: "key", key: "Tab" }); }
          if (entry.type === "stepped-in") setTimeout(() => { answeredAt = Date.now(); driver.answer(); }, 300);
        },
      }));
      expect(await driver.ended).toMatchObject({ state: "done" });
      expect(types(run)).toContain("stepped-in");
      // It went on by the answer, after the 100 ms it would have gone on by itself.
      expect(types(run).filter((type) => type === "release")).toHaveLength(1);
      expect(answeredAt! - heldAt!).toBeGreaterThanOrEqual(250);
    });
  });

  it("fails when a phase is over its limit, after ending it", async () => {
    const run = await startRun(folder());
    run.request.limits = { ...run.request.limits, voice: 0.001 };
    let ended = false;
    const end = await drive(run, working(run, { async phase(phase, { signal }) {
      if (phase !== "voice") return doPhase(run, phase);
      await new Promise((_, reject) => { signal!.addEventListener("abort", () => { ended = true; reject(signal!.reason as Error); }); });
    } })).ended;
    expect(ended).toBe(true);
    expect(end).toMatchObject({ state: "failed", finished: ["record"], ended: { phase: "voice",
      message: "voicing took longer than its limit of 0.001 minutes (limits.voice in flow-reel.json)" } });
  });

  it("says where the reel is, and which newer run's is in its place", async () => {
    const run = await startRun(folder());
    const end = await drive(run, working(run, { async phase(phase) { await doPhase(run, phase); if (phase === "publish") return { reel: "/runs/1/reel", newer: 2 }; } })).ended;
    expect(end.reel).toEqual({ path: "/runs/1/reel", newer: 2 });
  });

  it("goes on after it failed, keeping the results that still hold", async () => {
    const run = await startRun(folder());
    await drive(run, working(run, { async phase(phase) { if (phase === "render") throw new Error("no disk space"); await doPhase(run, phase); } })).ended;
    writeFileSync(join(run.dir, "plan/plan.txt"), "plam");
    expect(await whatNext(run, read(run)!)).toEqual({ resume: "render" }); // only contents tell
    expect(await whatNext(run, read(run)!, "contents")).toEqual({ resume: "plan" });
    const did: Phase[] = [];
    const end = await drive(run, working(run, { async phase(phase) { did.push(phase); await doPhase(run, phase); } })).ended;
    expect(end.state).toBe("done");
    expect(did).toEqual(["plan", "render", "publish"]);
    expect(types(run).slice(types(run).indexOf("resumed"))).toEqual(["resumed", "phase-finished record", "phase-finished voice",
      "phase-started plan", "phase-finished plan", "phase-started render", "phase-finished render", "phase-started publish", "phase-finished publish", "done"]);
    expect(readFileSync(join(run.dir, "plan/plan.txt"), "utf8")).toBe("plan");
  });
});
