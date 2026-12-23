// Notes on a reel (GH-185), against composes made here.
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { rememberWorkspace } from "../../src/host/data.ts";
import { addNote, allNotes, handOver, notesOf, resolveNote } from "../../src/studio/notes.ts";
import { findWorkspace } from "../../src/workspace/workspace.ts";
import { CONFIG, compose, folder, project, writeReel } from "./runs.ts";

vi.setConfig({ testTimeout: 30_000 });
const ID = CONFIG.workspace.id;

async function setUp() {
  const [data, root] = [folder(), project()];
  rememberWorkspace(data, findWorkspace(root));
  await compose(data, root, ["Open it.", "Save."], 4000);
  writeReel(join(root, "reels/out/a.reel"), ["Open it.", "Save."], 4000);
  return { data, root };
}

describe("notes on a reel", () => {
  it("are written at a step of the version in the folder, and handed over while open", async () => {
    const { data } = await setUp();
    const at = new Date("2026-11-29T10:00:00Z");
    expect(addNote(data, ID, "a", 1500, "  Wait until it is open. ", at)).toEqual({ id: 1, ms: 1500, text: "Wait until it is open.",
      at: at.toISOString(), step: { number: 2, comment: "Save." }, version: 1, run: "shop/1" });
    addNote(data, ID, "a", 200, "Say workspace.", at);
    const { notes, request } = notesOf(data, ID, "a");
    expect(notes.map(({ id }) => id)).toEqual([2, 1]);
    expect(request).toBe("Review notes on the reel of reels/a.reel.ts (version 1). Change the script for each note, keep the rest as it is, then compose it again with flow-reel:\n\n"
      + '1. At 0:00, step 1 ("Open it."): Say workspace.\n2. At 0:01, step 2 ("Save."): Wait until it is open.\n');
    expect(resolveNote(data, ID, "a", 2, true, at)).toMatchObject({ id: 2, resolved: at.toISOString() });
    expect(notesOf(data, ID, "a").notes.map(({ id }) => id)).toEqual([1, 2]);
    expect(notesOf(data, ID, "a").request).not.toContain("Say workspace.");
    expect(resolveNote(data, ID, "a", 2, false)).not.toHaveProperty("resolved");
    expect(() => resolveNote(data, ID, "a", 9, true)).toThrow("a has no note 9");
    expect(() => addNote(data, ID, "a", 100, "  ")).toThrow("a note needs some text");
  });

  it("stay open across versions, saying the one they were written on", async () => {
    const { data, root } = await setUp();
    addNote(data, ID, "a", 1500, "Wait.");
    await compose(data, root, ["Open it.", "Save it."], 4100);
    expect(notesOf(data, ID, "a")).toMatchObject({ version: 2, notes: [{ version: 1 }] });
    expect(notesOf(data, ID, "a").request).toContain('step 2 ("Save.") (written on version 1): Wait.');
  });

  it("are all listed, by reel, for the Notes page", async () => {
    const { data } = await setUp();
    expect(allNotes(data)).toEqual([]);
    addNote(data, ID, "a", 1500, "Wait.");
    expect(allNotes(data)).toMatchObject([{ workspace: ID, name: "a", version: 1, notes: [{ text: "Wait." }] }]);
  });

  it("are handed over without a step or version when there is none", () => {
    expect(handOver("x.reel.ts", [{ id: 1, ms: 61_000, text: "Slower.", at: "" }])).toBe(
      "Review notes on the reel of x.reel.ts. Change the script for each note, keep the rest as it is, then compose it again with flow-reel:\n\n1. At 1:01: Slower.\n");
  });
});
