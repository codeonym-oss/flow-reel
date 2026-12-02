// Run again on save catches a save its watcher missed, as on macOS right after it is switched on.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";

// A watcher that sees nothing.
vi.mock("node:fs", async (actual) => ({ ...await actual<typeof import("node:fs")>(), watch: () => ({ close() {} }) }));

const { OnSave } = await import("../../src/studio/on-save.ts");
const { project } = await import("./runs.ts");

describe("run again on save", () => {
  it("starts a run within a second or so of a save the watcher missed, once", async () => {
    const file = join(project(), "reels/a.reel.ts");
    const started: string[] = [];
    const onSave = new OnSave({ start: async (path) => { started.push(path); }, going: () => false });
    try {
      onSave.set(file, true);
      writeFileSync(file, "changed");
      await vi.waitFor(() => expect(started).toEqual([file]), { timeout: 3000 });
      await new Promise((done) => setTimeout(done, 1500));
      expect(started).toEqual([file]);
    } finally { onSave.close(); }
  });
});
