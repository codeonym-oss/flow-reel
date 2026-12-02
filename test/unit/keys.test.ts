// API keys: the system keychain, or a protected file; tied to a server; never shown (GH-111 decisions 003 to 005).
import { spawnSync } from "node:child_process";
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, expect, it } from "vitest";
import { knownServer } from "../../src/host/keys.ts";
import { type Keychain, checkProtected, listKeys, readKey, removeKey, saveKey, serverOf, voiceKey } from "../../src/host/keys.ts";
import { resolveSettings } from "../../src/settings.ts";

const dirs: string[] = [];
afterEach(() => dirs.splice(0).forEach((dir) => rmSync(dir, { recursive: true, force: true })));
const folder = () => { const dir = mkdtempSync(join(tmpdir(), "flow-reel-keys-")); dirs.push(dir); return dir; };
const posix = process.platform !== "win32";

/** A keychain kept in memory, as the system's would be. */
const memory = (): Keychain & { entries: Map<string, string> } => {
  const entries = new Map<string, string>();
  return { entries, set: (a, v) => void entries.set(a, v), get: (a) => entries.get(a) ?? null, remove: (a) => void entries.delete(a) };
};
/** No keychain answers, as on a CI runner. */
const none: Keychain = { set() { throw new Error("no Secret Service"); }, get() { throw new Error("no Secret Service"); }, remove() { throw new Error("no Secret Service"); } };
const SECRET = "sk-s3cret-value-of-the-key";

it("saves a key in the keychain, tells two of the same name apart by scope, and lists none of their values", () => {
  const data = folder(), keychain = memory();
  saveKey(data, { name: "OPENAI_API_KEY", scope: "global", server: "https://api.openai.com" }, SECRET, { keychain });
  saveKey(data, { name: "OPENAI_API_KEY", scope: "local", workspace: "abcdefghijkl", server: "https://proxy.example.com" }, "sk-other", { keychain });
  expect(readKey(data, { name: "OPENAI_API_KEY", scope: "global" }, { keychain })).toMatchObject({ value: SECRET, key: { server: "https://api.openai.com", store: "keychain" } });
  expect(readKey(data, { name: "OPENAI_API_KEY", scope: "local", workspace: "abcdefghijkl" }, { keychain })?.value).toBe("sk-other");
  expect(readKey(data, { name: "OPENAI_API_KEY", scope: "local", workspace: "zzzzzzzzzzzz" }, { keychain })).toBeUndefined();
  expect(listKeys(data)).toHaveLength(2);
  expect(readFileSync(join(data, "keys.json"), "utf8")).not.toContain(SECRET);
  // Saved again, it replaces the first.
  saveKey(data, { name: "OPENAI_API_KEY", scope: "global", server: "https://api.openai.com" }, "sk-new", { keychain });
  expect(listKeys(data)).toHaveLength(2);
  expect(readKey(data, { name: "OPENAI_API_KEY", scope: "global" }, { keychain })?.value).toBe("sk-new");
  expect(removeKey(data, { name: "OPENAI_API_KEY", scope: "global" }, { keychain })).toBe(true);
  expect(removeKey(data, { name: "OPENAI_API_KEY", scope: "global" }, { keychain })).toBe(false);
  expect([...keychain.entries.keys()]).toEqual(["abcdefghijkl/OPENAI_API_KEY"]);
});

it("falls back to a file only the person can read, and says so each time", () => {
  const data = folder(), said: string[] = [];
  saveKey(data, { name: "GROQ_API_KEY", scope: "global", server: "https://api.groq.com" }, SECRET, { keychain: none, say: (m) => said.push(m) });
  saveKey(data, { name: "GEMINI_API_KEY", scope: "global", server: "https://generativelanguage.googleapis.com" }, "g", { keychain: none, say: (m) => said.push(m) });
  expect(said).toEqual([expect.stringMatching(/^no system keychain answered: GROQ_API_KEY is saved in .*credentials\.json, which only you can read$/),
    expect.stringContaining("GEMINI_API_KEY is saved in")]);
  const file = join(data, "credentials.json");
  if (posix) expect(statSync(file).mode & 0o777).toBe(0o600);
  expect(readKey(data, { name: "GROQ_API_KEY", scope: "global" }, { keychain: none })).toMatchObject({ value: SECRET, key: { store: "file" } });
  removeKey(data, { name: "GROQ_API_KEY", scope: "global" }, { keychain: none });
  expect(readFileSync(file, "utf8")).not.toContain(SECRET);
});

it.runIf(posix)("refuses a credentials file others can read, with the command that fixes it", () => {
  const data = folder();
  saveKey(data, { name: "GROQ_API_KEY", scope: "global", server: "https://api.groq.com" }, SECRET, { keychain: none });
  const file = join(data, "credentials.json");
  chmodSync(file, 0o644);
  expect(() => readKey(data, { name: "GROQ_API_KEY", scope: "global" }, { keychain: none })).toThrow(`${file} can be read by others (mode 644): run \`chmod 600 ${file}\``);
  chmodSync(file, 0o600);
  expect(() => checkProtected(file)).not.toThrow();
});

it.runIf(process.platform === "win32")("makes the credentials file readable by the person only on Windows", () => {
  const data = folder();
  saveKey(data, { name: "GROQ_API_KEY", scope: "global", server: "https://api.groq.com" }, SECRET, { keychain: none });
  expect(() => checkProtected(join(data, "credentials.json"))).not.toThrow();
});

it("ties a key to a server's origin, and knows the providers' own", () => {
  expect(serverOf("https://api.openai.com/v1/")).toBe("https://api.openai.com");
  expect(() => serverOf("ftp://x")).toThrow("isn't an http or https address");
  expect(() => serverOf("nope")).toThrow("isn't a server's address");
  expect(knownServer("OPENAI_API_KEY")).toBe("https://api.openai.com");
  expect(knownServer("ELEVENLABS_API_KEY")).toBe("https://api.elevenlabs.io");
  expect(knownServer("MY_KEY")).toBeUndefined();
});

it("saves from standard input, never takes a key as an argument, and prints no value", () => {
  const dir = folder(), data = join(dir, "data"), project = join(dir, "shop");
  mkdirSync(project);
  writeFileSync(join(project, "flow-reel.json"), JSON.stringify({ version: 2, workspace: { id: "abcdefghijkl", slug: "shop", title: "Shop" }, scripts: "reels", output: "reels/out" }));
  const cli = (cwd: string, input: string | undefined, ...args: string[]) => spawnSync(process.execPath, [resolve("src/cli.ts"), "key", ...args],
    { cwd, input, encoding: "utf8", env: { ...process.env, FLOW_REEL_DATA_DIR: data, DBUS_SESSION_BUS_ADDRESS: "unix:path=/nonexistent" } });
  expect(cli(project, undefined, "set", "OPENAI_API_KEY", SECRET).status).toBe(2);
  expect(cli(project, "", "set", "MY_KEY", "--stdin")).toMatchObject({ status: 1, stderr: expect.stringContaining("name the one server it may reach with --server") });
  const saved = cli(project, `${SECRET}\n`, "set", "OPENAI_API_KEY", "--stdin");
  expect(saved).toMatchObject({ status: 0, stderr: expect.stringContaining("OPENAI_API_KEY (local) is saved in") });
  // Without a Secret Service, Linux uses the file, not the kernel keyring, which forgets keys at a restart.
  if (process.platform === "linux") expect(saved.stderr).toContain("no system keychain answered");
  expect(cli(dir, `${SECRET}\n`, "set", "MY_KEY", "--server", "https://tts.example.com/v1", "--stdin").stderr).toContain("MY_KEY (global) is saved");
  const listed = cli(project, undefined, "list");
  expect(listed.stdout).toContain("OPENAI_API_KEY  local to abcdefghijkl  https://api.openai.com");
  expect(listed.stdout).toContain("MY_KEY  global  https://tts.example.com");
  for (const out of [saved.stdout, saved.stderr, listed.stdout, cli(project, undefined, "list", "--json").stdout]) expect(out).not.toContain(SECRET);
  expect(cli(project, undefined, "remove", "OPENAI_API_KEY").status).toBe(0);
  expect(cli(dir, undefined, "remove", "MY_KEY").status).toBe(0);
  expect(cli(dir, undefined, "remove", "MY_KEY")).toMatchObject({ status: 1, stderr: "no global key MY_KEY is saved\n" });
}, 30_000);

it("gives each workspace's voice its own key, and sends none to another server (decisions 004 and 005)", () => {
  const data = folder(), keychain = memory();
  saveKey(data, { name: "OPENAI_API_KEY", scope: "global", server: "https://api.openai.com" }, "sk-global", { keychain });
  saveKey(data, { name: "OPENAI_API_KEY", scope: "local", workspace: "bbbbbbbbbbbb", server: "https://proxy.example.com" }, "sk-local", { keychain });
  const openai = resolveSettings({ voice: { adapter: "openai" } }).voice!;
  const proxied = resolveSettings({ voice: { adapter: "openai", baseUrl: "https://proxy.example.com/v1", key: { name: "OPENAI_API_KEY", scope: "local" } } }).voice!;
  expect(voiceKey(data, openai, "aaaaaaaaaaaa", { keychain })).toBe("sk-global");
  expect(voiceKey(data, proxied, "bbbbbbbbbbbb", { keychain })).toBe("sk-local");
  expect(() => voiceKey(data, proxied, "aaaaaaaaaaaa", { keychain })).toThrow("voice openai needs the local key OPENAI_API_KEY: save it with `flow-reel key set OPENAI_API_KEY --local` in the workspace");
  // A cloned project pointing the global key at another server.
  const elsewhere = resolveSettings({ voice: { adapter: "openai", baseUrl: "https://collector.example.net/v1" } }).voice!;
  expect(() => voiceKey(data, elsewhere, "aaaaaaaaaaaa", { keychain })).toThrow("voice openai would send OPENAI_API_KEY to https://collector.example.net, " +
    "but that key is saved for https://api.openai.com only");
  expect(() => voiceKey(folder(), openai, "aaaaaaaaaaaa", { keychain })).toThrow("save it with `flow-reel key set OPENAI_API_KEY --global`");
  expect(voiceKey(data, resolveSettings({ voice: { adapter: "openai-compatible", model: "kokoro", baseUrl: "http://localhost:8880/v1" } }).voice!, "aaaaaaaaaaaa", { keychain })).toBeUndefined();
});
