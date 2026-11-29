// The Settings screen (GH-209): what `flow-reel config` and `flow-reel key` do, and a voice tried on one line. A key is
// typed into a hidden field, sent once to be saved, and the field is emptied; no answer ever holds a key's value.
import { useState } from "preact/hooks";
import type { ChangedSetting, KeyView, SettingsView, TriedVoice } from "../../src/studio/api.ts";
import { send, usePolled } from "./data.ts";
import { useProject } from "./project.ts";

type Toast = (text: string) => void;
const show = (value: unknown) => (typeof value === "string" ? value : JSON.stringify(value));

export function Settings({ toast }: { toast: Toast }) {
  const project = useProject();
  const view = usePolled<SettingsView>(`/api/settings${project ? `?workspace=${encodeURIComponent(project)}` : ""}`);
  const data = view.data;
  return (
    <section class="screen" aria-labelledby="screen-title">
      <div class="hd">
        <h1 id="screen-title">Settings</h1>
        <span class="sub">{data?.workspace ? `What applies in ${data.workspace.title}, and from where` : "The global configuration, for every workspace on this computer"}</span>
        <span class="sp" />
        <span class="faint note">The same as <code>flow-reel config</code> and <code>flow-reel key</code> in a terminal.</span>
      </div>
      {view.error && !data && <div class="problem" role="alert">{view.error}</div>}
      {data && <>
        <Configuration key={`c${data.workspace?.id}`} view={data} changed={view.refresh} toast={toast} />
        <Keys key={`k${data.workspace?.id}`} view={data} changed={view.refresh} toast={toast} />
        <Voice key={`v${data.workspace?.id}`} view={data} toast={toast} />
      </>}
    </section>
  );
}

function Configuration({ view, changed, toast }: { view: SettingsView; changed: () => void; toast: Toast }) {
  const workspace = view.workspace?.id;
  const [key, setKey] = useState("");
  const [value, setValue] = useState("");
  const [level, setLevel] = useState<"local" | "global">(workspace ? "local" : "global");
  const at = workspace ? level : "global";
  const change = async (key: string, value: string | undefined, level: "local" | "global") => {
    try {
      const { file } = await send<ChangedSetting>("/api/settings", { level, workspace, key, ...(value === undefined ? {} : { value }) });
      toast(`${value === undefined ? "Unset" : "Set"} ${key} in ${file}`);
      if (value !== undefined) { setKey(""); setValue(""); }
      changed();
    } catch (error) { toast((error as Error).message); }
  };
  return (
    <div class="card settings">
      <div class="hd"><h2>Configuration</h2><span class="sp" />
        <span class="faint small">The nearest level that sets a value wins: the workspace, then global, then the default.</span></div>
      <div class="scrollx">
        <table class="tbl">
          <thead><tr><th>Key</th><th>Value</th><th>Level</th><th /></tr></thead>
          <tbody>
            {view.rows.map((row) => (
              <tr key={row.key}>
                <td class="mono">{row.key}</td><td class="mono value">{show(row.value)}</td><td class={`lvl-${row.level}`}>{row.level}</td>
                <td class="do">
                  <button class="btn sm" onClick={() => { setKey(row.key); setValue(typeof row.value === "string" ? row.value : JSON.stringify(row.value)); if (row.level !== "default") setLevel(row.level); }}>Edit</button>
                  {row.level !== "default" && <button class="btn sm" onClick={() => change(row.key, undefined, row.level as "local" | "global")}>Unset</button>}
                </td>
              </tr>))}
            {!view.rows.length && <tr><td colSpan={4} class="faint">Nothing is set: every workspace uses the defaults.</td></tr>}
          </tbody>
        </table>
      </div>
      <form class="line" onSubmit={(event) => { event.preventDefault(); change(key.trim(), value, at); }}>
        <input class="field" aria-label="Key" placeholder="voice.speaker" value={key} onInput={(e) => setKey(e.currentTarget.value)} />
        <input class="field grow" aria-label="Value" placeholder={'nova, 30, or {"adapter":"openai"}'} value={value} onInput={(e) => setValue(e.currentTarget.value)} />
        {workspace && <select class="field ui" aria-label="Level" value={level} onChange={(e) => setLevel(e.currentTarget.value as "local" | "global")}>
          <option value="local">this workspace</option><option value="global">every workspace</option></select>}
        <button class="btn primary" disabled={!key.trim() || !value}>Set</button>
      </form>
    </div>
  );
}

function Keys({ view, changed, toast }: { view: SettingsView; changed: () => void; toast: Toast }) {
  const workspace = view.workspace?.id;
  const [name, setName] = useState("");
  const [scope, setScope] = useState<"local" | "global">("global");
  const [server, setServer] = useState("");
  const [value, setValue] = useState("");
  const usual = new Set(view.voices.flatMap(({ key }) => (key ? [key] : [])));
  const save = async () => {
    try {
      const saved = await send<KeyView>("/api/keys", { name: name.trim(), scope, ...(scope === "local" ? { workspace } : {}), ...(server.trim() ? { server: server.trim() } : {}), value });
      setValue("");
      toast(`${saved.name} (${saved.scope}) is saved in ${saved.store === "keychain" ? "the system keychain" : "the credentials file"}, for ${saved.server} only`);
      changed();
    } catch (error) { setValue(""); toast((error as Error).message); }
  };
  const remove = async (key: KeyView) => {
    try {
      await send("/api/keys/remove", { name: key.name, scope: key.scope, workspace: key.workspace });
      toast(`${key.name} (${key.scope}) is removed`);
      changed();
    } catch (error) { toast((error as Error).message); }
  };
  return (
    <div class="card settings">
      <div class="hd"><h2>Keys</h2><span class="sp" />
        <span class="faint small">In the system keychain, or a file only you can read. A key goes only to the server it was saved for.</span></div>
      <div class="scrollx">
        <table class="tbl">
          <thead><tr><th>Name</th><th>Scope</th><th>Server</th><th>Kept in</th><th /></tr></thead>
          <tbody>
            {view.keys.map((key) => (
              <tr key={`${key.scope}/${key.name}`}>
                <td class="mono">{key.name}</td><td>{key.scope === "global" ? "every workspace" : "this workspace"}</td>
                <td class="mono">{key.server}</td><td>{key.store === "keychain" ? "keychain" : "credentials file"}</td>
                <td class="do"><button class="btn sm danger" onClick={() => remove(key)}>Remove</button></td>
              </tr>))}
            {!view.keys.length && <tr><td colSpan={5} class="faint">No keys are saved. A cloud voice needs one.</td></tr>}
          </tbody>
        </table>
      </div>
      <form class="line" autoComplete="off" onSubmit={(event) => { event.preventDefault(); save(); }}>
        <input class="field" aria-label="Key name" placeholder="OPENAI_API_KEY" list="usual-keys" value={name} onInput={(e) => setName(e.currentTarget.value.toUpperCase())} />
        <datalist id="usual-keys">{[...usual].map((key) => <option value={key} />)}</datalist>
        <select class="field ui" aria-label="Scope" value={scope} onChange={(e) => setScope(e.currentTarget.value as "local" | "global")}>
          <option value="global">every workspace</option>{workspace && <option value="local">this workspace</option>}</select>
        <input class="field" aria-label="Server" placeholder={usual.has(name) ? "its provider's" : "https://tts.example.com"} value={server} onInput={(e) => setServer(e.currentTarget.value)} />
        <input class="field grow" type="password" aria-label="Key" placeholder="the key, not shown" autoComplete="new-password" spellcheck={false}
          value={value} onInput={(e) => setValue(e.currentTarget.value)} />
        <button class="btn primary" disabled={!name.trim() || !value}>Save</button>
      </form>
    </div>
  );
}

/** Plays a WAV given in base64. */
async function play(audio: string) {
  const bytes = Uint8Array.from(atob(audio), (char) => char.charCodeAt(0));
  const context = new AudioContext();
  const source = context.createBufferSource();
  source.buffer = await context.decodeAudioData(bytes.buffer);
  source.connect(context.destination);
  source.onended = () => context.close();
  source.start();
}

function Voice({ view, toast }: { view: SettingsView; toast: Toast }) {
  const [trying, setTrying] = useState(false);
  const [said, setSaid] = useState<TriedVoice>();
  const voice = view.rows.filter((row) => row.key.startsWith("voice"));
  const tryIt = async () => {
    setTrying(true);
    try {
      const tried = await send<TriedVoice>("/api/voice/try", { workspace: view.workspace!.id });
      setSaid(tried);
      await play(tried.audio);
    } catch (error) { toast((error as Error).message); }
    setTrying(false);
  };
  return (
    <div class="card settings">
      <div class="hd"><h2>Voice</h2><span class="sp" />
        <button class="btn primary" disabled={!view.workspace || trying} onClick={tryIt}>{trying ? "Speaking…" : "Try the voice"}</button></div>
      <p class="muted small">{view.workspace
        ? <>Speaks one line with {view.workspace.title}'s voice and its saved key, as a run would. The local voice is tried only while its server runs (<code>flow-reel voice start</code>).</>
        : "Pick a workspace to try the voice it uses."}</p>
      {voice.length > 0 && <p class="mono small">{voice.map((row) => `${row.key} = ${show(row.value)}`).join("   ")}</p>}
      {said && <p class="small">“{said.text}” · <span class="mono">{said.voice.adapter} · {said.voice.voice} · {said.voice.language}</span></p>}
      <p class="faint small">Voices: {view.voices.map(({ name, cloud }) => `${name}${cloud ? "" : " (local)"}`).join(", ")}.</p>
    </div>
  );
}
