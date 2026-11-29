// The global configuration, and `flow-reel config` (GH-111 decisions 001 and 002).
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, expect, it } from "vitest";
import { effective } from "../../src/workspace/configure.ts";
import type { Config } from "../../src/workspace/config.ts";
import { layered, readGlobal } from "../../src/workspace/global.ts";

const dirs: string[] = [];
afterEach(() => dirs.splice(0).forEach((dir) => rmSync(dir, { recursive: true, force: true })));
const folder = () => { const dir = mkdtempSync(join(tmpdir(), "flow-reel-config-")); dirs.push(dir); return dir; };
const local: Config = { version: 2, workspace: { id: "abcdefghijkl", slug: "shop", title: "Shop" }, scripts: "reels", output: "reels/out" };
const cli = (cwd: string, data: string, ...args: string[]) => spawnSync(process.execPath, [resolve("src/cli.ts"), "config", ...args],
  { cwd, encoding: "utf8", env: { ...process.env, FLOW_REEL_DATA_DIR: data } });

it("takes the nearest level, and a voice entry whole (decision 001)", () => {
  const global = { version: 1 as const, integration: "playwright", voice: { adapter: "openai", speaker: "nova" } };
  expect(layered(local, global)).toEqual({ integration: "playwright", voice: { adapter: "openai", speaker: "nova" } });
  expect(layered({ ...local, voice: { adapter: "gemini" } }, global).voice).toEqual({ adapter: "gemini" });
  expect(layered(local, { version: 1 })).toEqual({});
  const rows = effective({ ...local, limits: { render: 10 } }, { ...global, limits: { render: 30, record: 20 } });
  expect(rows).toContainEqual({ key: "voice.speaker", value: "nova", level: "global" });
  expect(rows).toContainEqual({ key: "limits.render", value: 10, level: "local" });
  expect(rows).toContainEqual({ key: "limits.record", value: 20, level: "global" });
  expect(rows).toContainEqual({ key: "keepRuns", value: 5, level: "default" });
  expect(effective(local, { version: 1 })).toContainEqual({ key: "voice", value: "none: a silent reel, with captions", level: "default" });
});

it("reads an empty global configuration when there is none, and refuses a wrong one", () => {
  const data = folder();
  expect(readGlobal(data)).toEqual({ version: 1 });
  writeFileSync(join(data, "config.json"), JSON.stringify({ version: 1, brand: {} }));
  expect(() => readGlobal(data)).toThrow('unknown key "brand"');
  writeFileSync(join(data, "config.json"), JSON.stringify({ version: 1, voice: { adapter: "openai", apiKey: "sk-1" } }));
  expect(() => readGlobal(data)).toThrow("keys don't go in");
});

it("writes the global configuration or the workspace's, and lists where each value comes from (decision 002)", () => {
  const dir = folder(), data = join(dir, "data"), project = join(dir, "shop"), elsewhere = join(dir, "elsewhere");
  mkdirSync(project); mkdirSync(elsewhere);
  writeFileSync(join(project, "flow-reel.json"), JSON.stringify(local));
  expect(cli(elsewhere, data, "set", "voice.adapter", "openai")).toMatchObject({ status: 1, stderr: expect.stringContaining("or give --global") });
  expect(cli(elsewhere, data, "set", "voice", '{"adapter":"openai","speaker":"nova"}', "--global").status).toBe(0);
  expect(cli(elsewhere, data, "set", "limits.render", "30", "--global").status).toBe(0);
  expect(JSON.parse(readFileSync(join(data, "config.json"), "utf8"))).toEqual({ version: 1, voice: { adapter: "openai", speaker: "nova" }, limits: { render: 30 } });
  expect(cli(project, data, "list").stdout).toContain("voice.speaker = nova  (global)\n");
  expect(cli(project, data, "set", "voice.adapter", "qwen3-tts-0.6b").status).toBe(0);
  const listed = cli(project, data, "list", "--json");
  expect(JSON.parse(listed.stdout)).toContainEqual({ key: "voice.adapter", value: "qwen3-tts-0.6b", level: "local" });
  expect(JSON.parse(listed.stdout).map((row: { key: string }) => row.key)).not.toContain("voice.speaker");
  expect(cli(project, data, "get", "voice.adapter").stdout).toBe("qwen3-tts-0.6b\n");
  expect(cli(project, data, "unset", "voice").status).toBe(0);
  expect(cli(project, data, "get", "voice")).toMatchObject({ status: 1, stderr: "voice isn't set in the local configuration\n" });
  expect(JSON.parse(readFileSync(join(project, "flow-reel.json"), "utf8"))).toEqual(local);
  expect(cli(project, data, "set", "scripts", "x")).toMatchObject({ status: 1, stderr: expect.stringContaining("isn't a setting of flow-reel.json") });
  expect(cli(project, data, "set", "keepRuns", "0")).toMatchObject({ status: 1, stderr: expect.stringContaining("keepRuns must be a whole number") });
  expect(cli(project, data, "list", "--global", "--local").status).toBe(2);
}, 30_000);
