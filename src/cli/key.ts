// `flow-reel key set|remove|list`: API keys in the system keychain, or a protected file (GH-111 decisions 003 and 005).
// A key is typed hidden or read from standard input, never an argument, and no command prints one.
import { dataDir } from "../host/data.ts";
import { type SavedKey, type Scope, keyName, listKeys, removeKey, saveKey, serverOf } from "../host/keys.ts";
import { KNOWN } from "../settings.ts";
import { findWorkspace } from "../workspace/workspace.ts";
import { type Command, EXIT, UsageError, parse } from "./command.ts";

/** The server a known provider's usual key goes to: a key named OPENAI_API_KEY is OpenAI's. */
export function knownServer(name: string): string | undefined {
  const servers = new Set(Object.values(KNOWN.voices).flatMap(({ cloud }) =>
    cloud?.apiKeyEnv === name && cloud.baseUrl ? [serverOf(cloud.baseUrl)] : []));
  return servers.size === 1 ? [...servers][0] : undefined;
}

/** Reads a line from the terminal without showing it, or all of standard input. */
async function readValue(fromStdin: boolean): Promise<string> {
  const input = process.stdin;
  if (fromStdin) {
    let text = "";
    for await (const chunk of input) text += chunk;
    return text.replace(/\r?\n$/, "");
  }
  if (!input.isTTY) throw new UsageError("no terminal to type the key in: pass it on standard input with --stdin");
  process.stderr.write("key (not shown): ");
  input.setRawMode(true);
  input.setEncoding("utf8");
  return new Promise((resolve, reject) => {
    let value = "";
    const done = (error?: Error) => {
      input.setRawMode(false);
      input.pause();
      input.off("data", onData);
      process.stderr.write("\n");
      if (error) reject(error); else resolve(value);
    };
    const onData = (chunk: string) => {
      for (const char of chunk) {
        if (char === "\r" || char === "\n") return done();
        if (char === "\u0003") return done(new Error("cancelled"));
        if (char === "\u007f" || char === "\b") value = value.slice(0, -1);
        else value += char;
      }
    };
    input.on("data", onData);
    input.resume();
  });
}

const where = (key: SavedKey) => key.store === "keychain" ? "the system keychain" : "the credentials file";

export const key: Command = {
  summary: "save, remove or list the API keys voices use",
  usage: "flow-reel key set <NAME> [--global|--local] [--server <url>] [--stdin]\n" +
    "       flow-reel key remove <NAME> [--global|--local]\n" +
    "       flow-reel key list [--json]",
  async run(args) {
    const { positionals: [action, name, ...extra], flags } = parse(args,
      { global: "switch", local: "switch", server: "text", stdin: "switch", json: "switch" }, { min: 1, max: 2 });
    if (extra.length) throw new UsageError("unexpected argument");
    if (flags.global && flags.local) throw new UsageError("--global and --local can't be given together");
    const data = dataDir();
    if (action === "list") {
      if (name) throw new UsageError("key list takes no argument");
      const keys = listKeys(data);
      if (flags.json) console.log(JSON.stringify(keys, null, 2));
      else if (!keys.length) console.log("no keys are saved: `flow-reel key set <NAME>` saves one");
      else for (const saved of keys) console.log(`${saved.name}  ${saved.scope === "global" ? "global" : `local to ${saved.workspace}`}  ${saved.server}  (${where(saved)})`);
      return EXIT.ok;
    }
    if (action !== "set" && action !== "remove") throw new UsageError(`unknown action ${JSON.stringify(action)}: set, remove or list`);
    if (!name) throw new UsageError(`key ${action} takes the key's name, such as OPENAI_API_KEY`);
    keyName(name);
    // A local key belongs to the workspace it is saved in; outside one, a key is global.
    let scope: Scope = flags.global ? "global" : "local";
    let workspace: string | undefined;
    if (scope === "local") {
      try { workspace = findWorkspace(process.cwd()).config.workspace.id; }
      catch (error) {
        if (flags.local) throw error;
        scope = "global";
      }
    }
    const which = { name, scope, ...(workspace ? { workspace } : {}) };
    if (action === "remove") {
      const removed = removeKey(data, which);
      console.error(removed ? `${name} (${scope}) is removed` : `no ${scope} key ${name} is saved`);
      return removed ? EXIT.ok : EXIT.failed;
    }
    const server = flags.server ? serverOf(flags.server) : knownServer(name);
    if (!server) throw new Error(`${name} isn't a known provider's key: name the one server it may reach with --server <url>`);
    const value = await readValue(!!flags.stdin);
    const saved = saveKey(data, { ...which, server }, value, { say: (message) => console.error(message) });
    console.error(`${name} (${scope}) is saved in ${where(saved)}, for ${server} only`);
    return EXIT.ok;
  },
};
