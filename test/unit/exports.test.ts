// Exports (GH-186): Markdown written beside a reel.
import { readFileSync, utimesSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { rememberWorkspace } from "../../src/host/data.ts";
import { exportMarkdown, exportsOf, markdown } from "../../src/studio/exports.ts";
import { findWorkspace } from "../../src/workspace/workspace.ts";
import { CONFIG, folder, project, writeReel } from "./runs.ts";

const ID = CONFIG.workspace.id;

describe("exports", () => {
  it("write the reel's Markdown beside it, and say when the reel was made again since", () => {
    const [data, root] = [folder(), project()];
    rememberWorkspace(data, findWorkspace(root));
    expect(() => exportMarkdown(data, ID, "a")).toThrow("a has no reel to export yet");
    const reel = join(root, "reels/out/a.reel");
    writeReel(reel, ["Open it.", undefined, "Save."], 61_000);
    expect(exportMarkdown(data, ID, "a")).toEqual({ file: join(root, "reels/out/a.md"), path: "reels/out/a.md" });
    expect(readFileSync(join(root, "reels/out/a.md"), "utf8")).toContain("- **0:02** Save.\n");
    expect(exportsOf(data, ID, "a")).toEqual({ folder: reel, files: [{ format: "md", path: "reels/out/a.md", at: expect.any(String), bytes: expect.any(Number) }] });
    const later = new Date(Date.now() + 60_000);
    utimesSync(join(reel, "manifest.json"), later, later);
    expect(exportsOf(data, ID, "a").files[0]).toMatchObject({ older: true });
  });

  it("shows the video with its captions, and the comments as plain text", () => {
    expect(markdown("a_b", "reels/a_b.reel.ts", "a_b.reel", { video: { file: "video.mp4", durationMs: 12_533 },
      steps: [{ comment: "  Type <b>Ada</b> &\n *now* ", startMs: 607 }, { startMs: 3000 }, { comment: " ", startMs: 4000 }] }, true)).toBe([
      "<!-- Exported by flow-reel from reels/a_b.reel.ts. Exporting again replaces this file. -->",
      "# a\\_b",
      "",
      '<video src="a_b.reel/video.mp4" controls width="960">',
      '  <track src="a_b.reel/captions.vtt" kind="captions" label="Captions" default>',
      "</video>",
      "",
      "[Watch the video](a_b.reel/video.mp4) (0:12)",
      "",
      "## What is said",
      "",
      "- **0:00** Type &lt;b&gt;Ada&lt;/b&gt; &amp; \\*now\\*",
      "",
    ].join("\n"));
  });
});
