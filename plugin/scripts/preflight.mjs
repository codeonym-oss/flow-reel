#!/usr/bin/env node
// Checks what `flow-reel compose` needs, and changes nothing (GH-6 decision 009): Node, an engine whose daemon
// answers, a runtime the plugin supports, the workspace, the composer image, the voice and its key, the script and
// whether it asks a person (GH-226), and the app's URL.
// Exit 0: every check passes. 1: a check failed. 2: bad arguments.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const USAGE = "usage: preflight.mjs [--url <url>] [--version <runtime>] [--script <file>] [--json]";
const here = dirname(fileURLToPath(import.meta.url));

function parse(argv) {
  const args = { json: false };
  for (let i = 0; i < argv.length; i++) {
    const flag = argv[i];
    if (flag === "--json") args.json = true;
    else if (flag === "--help" || flag === "-h") args.help = true;
    else if (["--url", "--version", "--script"].includes(flag) && argv[i + 1] !== undefined && !argv[i + 1].startsWith("--")) {
      args[flag.slice(2)] = argv[++i];
    } else return undefined;
  }
  return args;
}

/** The range forms the plugin states: `>=A.B.C`, or `>=A.B.C <X.Y.Z`. */
export function satisfies(version, range) {
  const match = /^>=(\d+\.\d+\.\d+)(?: <(\d+\.\d+\.\d+))?$/.exec(range);
  if (!match || !/^\d+\.\d+\.\d+/.test(version)) return false;
  const parts = (v) => v.split(/[-+]/)[0].split(".").map(Number);
  const cmp = (a, b) => {
    const [x, y] = [parts(a), parts(b)];
    for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i];
    return 0;
  };
  return cmp(version, match[1]) >= 0 && (match[2] === undefined || cmp(version, match[2]) < 0);
}

export function supportedRange() {
  const text = readFileSync(join(here, "../references/language.md"), "utf8");
  return /^\*\*Supported runtime:\*\* `([^`]+)`$/m.exec(text)?.[1];
}

/** The flow-reel installed for the script (or the current folder): the nearest node_modules/flow-reel upward. */
function installedVersion(from) {
  for (let dir = resolve(from); ; dir = dirname(dir)) {
    const pkg = join(dir, "node_modules/flow-reel/package.json");
    if (existsSync(pkg)) return { version: JSON.parse(readFileSync(pkg, "utf8")).version, where: pkg };
    if (dirname(dir) === dir) return undefined;
  }
}

/** Each cloud voice's usual key, saved global, and its provider's server; `openai-compatible` has neither. */
const CLOUD = {
  openai: ["OPENAI_API_KEY", "https://api.openai.com"],
  gemini: ["GEMINI_API_KEY", "https://generativelanguage.googleapis.com"],
  openrouter: ["OPENROUTER_API_KEY", "https://openrouter.ai"],
  together: ["TOGETHER_API_KEY", "https://api.together.ai"],
  groq: ["GROQ_API_KEY", "https://api.groq.com"],
  elevenlabs: ["ELEVENLABS_API_KEY", "https://api.elevenlabs.io"],
  "openai-compatible": [],
};

/** The keys `flow-reel key list --json` reports: names, scopes and servers, never a value; undefined when it can't run. */
function savedKeys(workspaceDir) {
  const installed = installedVersion(workspaceDir);
  if (!installed) return undefined;
  const cli = join(dirname(installed.where), "dist/cli.js");
  const result = spawnSync(process.execPath, [cli, "key", "list", "--json"], { cwd: workspaceDir, encoding: "utf8", timeout: 15_000 });
  try { return result.status === 0 ? JSON.parse(result.stdout) : undefined; } catch { return undefined; }
}

/** The workspace's flow-reel.json: the nearest one upward, as flow-reel itself looks for it. */
function findWorkspace(from) {
  for (let dir = resolve(from); ; dir = dirname(dir)) {
    const file = join(dir, "flow-reel.json");
    if (existsSync(file)) {
      try { return { file, config: JSON.parse(readFileSync(file, "utf8")) }; }
      catch (error) { return { file, error: error.message }; }
    }
    if (dirname(dir) === dir) return undefined;
  }
}

function checkWorkspace(found) {
  if (!found) return { status: "fail", detail: "no flow-reel.json here or above: not a workspace", fix: "npx flow-reel init --title <title>, at the project's root" };
  if (found.error) return { status: "fail", detail: `${found.file} can't be read: ${found.error}` };
  if (found.config?.version === 1) {
    return { status: "fail", detail: `${found.file} is from before flow-reel 0.8`,
      fix: "npx flow-reel init, at the project's root, takes it over and prints the git mv lines for its scripts" };
  }
  return { status: "ok", detail: `${found.config?.workspace?.title} (${found.file}); scripts in ${found.config?.scripts}, reels in ${found.config?.output}` };
}

/** The workspace's voice, and whether its key is saved for its server; never reads or prints the key's value. */
function checkVoice(config, readKeys) {
  const voice = config?.voice ?? {};
  const adapter = voice.adapter;
  if (!adapter) {
    return { status: "note", detail: "no voice is set: the reel will be silent, with captions",
      fix: "ask the person which voice they want, and set voice.adapter in flow-reel.json (references/comments.md, \"The voice\")" };
  }
  if (!(adapter in CLOUD)) return { status: "ok", detail: `${adapter}: a local voice (CPU, about a minute per comment)` };
  if ("apiKey" in voice) {
    return { status: "fail", detail: "flow-reel.json holds a key (voice.apiKey), which flow-reel refuses",
      fix: "remove it; the person saves the key with `npx flow-reel key set <NAME>` in their own terminal, and voice.key names it" };
  }
  const [usual, provider] = CLOUD[adapter];
  const key = voice.key ?? (usual ? { name: usual, scope: "global" } : undefined);
  if (!key) return { status: "ok", detail: `${adapter} at ${voice.baseUrl ?? "(no baseUrl)"}, with no key` };
  const named = `${key.name} (${key.scope})`;
  const keys = readKeys();
  const set = `the person runs \`npx flow-reel key set ${key.name} --${key.scope}\` in their own terminal${key.scope === "local" ? ", in the workspace" : ""}; it asks for the key without showing it. Never ask for the key`;
  if (!keys) return { status: "note", detail: `${adapter} sends ${named}; whether it is saved can't be checked without flow-reel installed here`, fix: set };
  const saved = keys.find((k) => k.name === key.name && k.scope === key.scope && (key.scope === "global" || k.workspace === config.workspace?.id));
  if (!saved) return { status: "fail", detail: `${adapter} needs ${named}, which isn't saved`, fix: set };
  let server = provider;
  try { if (voice.baseUrl) server = new URL(voice.baseUrl).origin; } catch { /* flow-reel itself says what is wrong */ }
  if (server && server !== saved.server) {
    return { status: "fail", detail: `${adapter} would send ${named} to ${server}, but it is saved for ${saved.server} only`,
      fix: "ask the person whether to trust that server; they fix voice.baseUrl, or save a key for it with `flow-reel key set <NAME> --server <url>`" };
  }
  return { status: "ok", detail: `${adapter}, key ${named} saved for ${saved.server}` };
}

const probe = (cmd, args) => spawnSync(cmd, args, { encoding: "utf8", timeout: 15_000 });

/** `source` with its comments and the text of its strings and regular expressions blanked, lines kept: what is left is
 * code. A template's `${…}` stays code. */
export function codeOf(source) {
  let out = "";
  const blank = (text) => text.replace(/[^\n]/g, " ");
  // The closing quote of each template whose `${…}` is open, by brace depth.
  const templates = [];
  let depth = 0;
  let i = 0;
  const string = (quote) => {
    let j = i + 1;
    while (j < source.length && source[j] !== quote && source[j] !== "\n") j += source[j] === "\\" ? 2 : 1;
    out += quote + blank(source.slice(i + 1, j)) + (source[j] === quote ? quote : "");
    i = source[j] === quote ? j + 1 : j;
  };
  // Template text from i (just after "`" or "}"), up to its end or its next "${".
  const template = () => {
    let j = i;
    while (j < source.length && source[j] !== "`" && !(source[j] === "$" && source[j + 1] === "{")) j += source[j] === "\\" ? 2 : 1;
    out += blank(source.slice(i, j));
    if (source[j] === "`") { out += "`"; i = j + 1; return; }
    out += "${";
    i = j + 2;
    templates.push(depth);
  };
  while (i < source.length) {
    const c = source[i];
    const next = source[i + 1];
    if (c === "/" && next === "/") {
      const end = source.indexOf("\n", i);
      const j = end === -1 ? source.length : end;
      out += blank(source.slice(i, j));
      i = j;
    } else if (c === "/" && next === "*") {
      const end = source.indexOf("*/", i + 2);
      const j = end === -1 ? source.length : end + 2;
      out += blank(source.slice(i, j));
      i = j;
    } else if (c === "/" && /(^|[(,=:[!&|?{};])\s*$/.test(out.slice(-40))) {
      // A regular expression: where a value starts, a "/" can't be a division.
      let j = i + 1;
      let inClass = false;
      while (j < source.length && source[j] !== "\n" && (inClass || source[j] !== "/")) {
        if (source[j] === "\\") j++;
        else if (source[j] === "[") inClass = true;
        else if (source[j] === "]") inClass = false;
        j++;
      }
      out += "/" + blank(source.slice(i + 1, j)) + (source[j] === "/" ? "/" : "");
      i = source[j] === "/" ? j + 1 : j;
    } else if (c === '"' || c === "'") string(c);
    else if (c === "`") { out += "`"; i++; template(); }
    else if (c === "{") { depth++; out += c; i++; }
    else if (c === "}" && templates.at(-1) === depth) { templates.pop(); out += "}"; i++; template(); }
    else { if (c === "}") depth--; out += c; i++; }
  }
  return out;
}

/** The script's `interrupt` calls that need a person: those without `autoResolve: true`. Read from its code, without
 * comments or strings, up to each call's closing parenthesis. */
export function askedInterrupts(text) {
  const source = codeOf(text);
  const asked = [];
  for (const match of source.matchAll(/\binterrupt\s*\(/g)) {
    let depth = 1;
    let end = match.index + match[0].length;
    while (end < source.length && depth) depth += { "(": 1, ")": -1 }[source[end++]] ?? 0;
    const call = source.slice(match.index, end);
    if (!/autoResolve\s*:\s*true/.test(call)) asked.push(source.slice(0, match.index).split("\n").length);
  }
  return asked;
}

async function checkUrl(url) {
  let parsed;
  try { parsed = new URL(url); } catch { return { status: "fail", detail: `${url} is not a URL` }; }
  if (!["http:", "https:"].includes(parsed.protocol)) return { status: "fail", detail: `${url} is not http or https` };
  try {
    const res = await fetch(parsed, { redirect: "manual", signal: AbortSignal.timeout(5000) });
    if (res.status >= 300 && res.status < 400) {
      return { status: "note", detail: `${url} answers ${res.status}, redirecting to ${res.headers.get("location")}; ` +
        "if that is a login, the composer's fresh browser won't be signed in" };
    }
    if (res.status >= 400) return { status: "fail", detail: `${url} answers ${res.status}` };
    return { status: "ok", detail: `${url} answers ${res.status}` };
  } catch (error) {
    return { status: "fail", detail: `${url} doesn't answer (${error.cause?.code ?? error.cause?.errors?.[0]?.code ?? error.cause?.message ?? error.name}); start the app first` };
  }
}

export async function preflight(args) {
  const checks = [];
  const add = (name, result) => checks.push({ name, ...result });

  const [major, minor] = process.versions.node.split(".").map(Number);
  add("node", major > 22 || (major === 22 && minor >= 18)
    ? { status: "ok", detail: `Node ${process.versions.node}` }
    : { status: "fail", detail: `Node ${process.versions.node}; flow-reel needs >=22.18`, fix: "install Node 22.18 or later" });

  let engine;
  const installed = [];
  for (const command of ["docker", "podman"]) {
    if (probe(command, ["--version"]).status !== 0) continue;
    installed.push(command);
    if (probe(command, ["info"]).status === 0) { engine = command; break; }
  }
  if (engine) add("engine", { status: "ok", detail: `${engine} answers` });
  else if (installed.length) add("engine", { status: "fail", detail: `${installed.join(" and ")} installed but not answering`, fix: "start the engine (Docker Desktop, `systemctl start docker`, or `podman machine start`)" });
  else add("engine", { status: "fail", detail: "neither Docker nor Podman is on PATH", fix: "install Docker or Podman" });

  const range = supportedRange();
  const found = args.version ? { version: args.version, where: "--version" } : installedVersion(args.script ? dirname(args.script) : process.cwd());
  if (!found) {
    add("runtime", { status: "fail", detail: "no flow-reel installed here and no --version given", fix: "npm install --save-dev flow-reel" });
  } else if (!satisfies(found.version, range)) {
    add("runtime", { status: "fail", detail: `flow-reel ${found.version} (${found.where}); this plugin supports ${range}`, fix: "npm install --save-dev flow-reel, or update the plugin" });
  } else add("runtime", { status: "ok", detail: `flow-reel ${found.version}, within ${range}` });

  const workspace = findWorkspace(args.script ? dirname(args.script) : process.cwd());
  add("workspace", checkWorkspace(workspace));
  if (engine && found) {
    // One composer image composes with every voice; the local voice is its own server (runtime 0.8).
    const present = (name, image, what) => add(name, probe(engine, ["image", "inspect", image]).status === 0
      ? { status: "ok", detail: `${image} is present` }
      : { status: "note", detail: `${image} isn't present; ${what}`, fix: `${engine} pull ${image}` });
    present("image", `ghcr.io/codeonym-oss/flow-reel:${found.version}`, "the first compose pulls it (several GB), or builds it if it can't");
    if (workspace?.config?.voice?.adapter === "qwen3-tts-0.6b") {
      present("voice-image", `ghcr.io/codeonym-oss/flow-reel-voice:${found.version}`, "the first compose that speaks pulls it (about 4.4 GB)");
    }
  }

  add("voice", checkVoice(workspace?.config, () => savedKeys(dirname(workspace.file))));

  if (args.script) {
    add("script", !existsSync(args.script)
      ? { status: "fail", detail: `${args.script} doesn't exist` }
      : !args.script.endsWith(".reel.ts")
        ? { status: "fail", detail: `${args.script} isn't named <name>.reel.ts`, fix: "rename it" }
        : { status: "ok", detail: `${args.script} exists` });
    const asked = existsSync(args.script) ? askedInterrupts(readFileSync(args.script, "utf8")) : [];
    if (asked.length) {
      add("interrupt", { status: "note", detail: `an interrupt needs a person (line ${asked.join(", ")}): a compose waits for an answer in the studio, and an unattended one (--unattended, CI) fails there`,
        fix: "tell the person; give it autoResolve and a default only if the reel may go on without them" });
    }
  }
  if (args.url) add("url", await checkUrl(args.url));
  return checks;
}

async function main() {
  const args = parse(process.argv.slice(2));
  if (!args) { console.error(USAGE); return 2; }
  if (args.help) { console.log(USAGE); return 0; }
  const checks = await preflight(args);
  if (args.json) console.log(JSON.stringify({ checks }, null, 2));
  else for (const c of checks) console.log(`${c.status.padEnd(4)} ${c.name}: ${c.detail}${c.fix ? `\n     fix: ${c.fix}` : ""}`);
  return checks.some((c) => c.status === "fail") ? 1 : 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = await main();
