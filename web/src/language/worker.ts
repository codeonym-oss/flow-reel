// The script editor's language service (GH-259, GH-257 decision 003): TypeScript 6's, in a worker, over the script
// and the types the web build bundles (flow-reel's, Playwright's, Node's and TypeScript's library). Nothing loads
// from the network.
import ts from "typescript-6";
import files from "virtual:script-types";
import type { Answer, Ask, Call, Completion, Hover, Problem } from "./protocol.ts";

const SCRIPT = "/project/reels/script.reel.ts";
const options: ts.CompilerOptions = {
  target: ts.ScriptTarget.ES2023, module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler,
  lib: ["lib.es2023.d.ts", "lib.dom.d.ts", "lib.dom.iterable.d.ts"], types: ["node"], typeRoots: ["/node_modules/@types"],
  strict: true, noEmit: true, allowImportingTsExtensions: true, skipLibCheck: true, esModuleInterop: true,
};

let text = "";
let version = 0;
const known = files as Record<string, string>;
const folders = new Set(Object.keys(known).flatMap((path) => path.split("/").slice(1, -1).map((_, i, parts) => `/${parts.slice(0, i + 1).join("/")}`)));

const host: ts.LanguageServiceHost = {
  getCompilationSettings: () => options,
  getScriptFileNames: () => [SCRIPT],
  getScriptVersion: (file) => (file === SCRIPT ? String(version) : "0"),
  getScriptSnapshot: (file) => {
    const content = file === SCRIPT ? text : known[file];
    return content === undefined ? undefined : ts.ScriptSnapshot.fromString(content);
  },
  getCurrentDirectory: () => "/project/reels",
  getDefaultLibFileName: () => "/lib/lib.d.ts",
  fileExists: (file) => file === SCRIPT || file in known,
  readFile: (file) => (file === SCRIPT ? text : known[file]),
  directoryExists: (dir) => dir === "/project" || dir === "/project/reels" || folders.has(dir.replace(/\/$/, "")),
  getDirectories: (dir) => [...folders].filter((one) => one.startsWith(`${dir.replace(/\/$/, "")}/`) && !one.slice(dir.length + 1).includes("/")).map((one) => one.slice(one.lastIndexOf("/") + 1)),
};
const service = ts.createLanguageService(host, ts.createDocumentRegistry());

const use = (next: string) => { if (next !== text) { text = next; version++; } };
const flat = (parts: readonly ts.SymbolDisplayPart[] | undefined) => ts.displayPartsToString(parts as ts.SymbolDisplayPart[] | undefined);
const docsOf = (docs?: readonly ts.SymbolDisplayPart[], tags?: readonly ts.JSDocTagInfo[]) =>
  [flat(docs), ...(tags ?? []).filter(({ name }) => name !== "internal").map(({ name, text }) => `@${name} ${flat(text)}`.trim())].filter(Boolean).join("\n\n");

/** A script's import of a file beside it isn't in the worker: its "cannot find module" isn't the person's mistake. */
const local = (problem: ts.Diagnostic) => problem.code === 2307 && /['"]\.\.?\//.test(ts.flattenDiagnosticMessageText(problem.messageText, "\n"));

function answer(ask: Ask): unknown {
  switch (ask.kind) {
    case "update": use(ask.text); return null;
    case "complete": {
      use(ask.text);
      const found = service.getCompletionsAtPosition(SCRIPT, ask.at, { includeCompletionsWithInsertText: true });
      return (found?.entries ?? []).slice(0, 400).map((entry): Completion => ({ name: entry.name, kind: entry.kind, sortText: entry.sortText, ...(entry.insertText ? { insertText: entry.insertText } : {}) }));
    }
    case "explain": {
      const details = service.getCompletionEntryDetails(SCRIPT, ask.at, ask.name, {}, undefined, undefined, undefined);
      return details ? { signature: flat(details.displayParts), docs: docsOf(details.documentation, details.tags) } : null;
    }
    case "hover": {
      use(ask.text);
      const info = service.getQuickInfoAtPosition(SCRIPT, ask.at);
      return info ? { from: info.textSpan.start, to: info.textSpan.start + info.textSpan.length, signature: flat(info.displayParts), docs: docsOf(info.documentation, info.tags) } satisfies Hover : null;
    }
    case "call": {
      use(ask.text);
      const help = service.getSignatureHelpItems(SCRIPT, ask.at, undefined);
      const item = help?.items[help.selectedItemIndex];
      if (!help || !item) return null;
      let signature = flat(item.prefixDisplayParts);
      let active: Call["active"] = null;
      item.parameters.forEach((parameter, i) => {
        if (i > 0) signature += flat(item.separatorDisplayParts);
        const shown = flat(parameter.displayParts);
        if (i === help.argumentIndex) active = [signature.length, signature.length + shown.length];
        signature += shown;
      });
      signature += flat(item.suffixDisplayParts);
      const typing = item.parameters[help.argumentIndex];
      return { signature, active, docs: [docsOf(typing?.documentation), docsOf(item.documentation, item.tags)].filter(Boolean).join("\n\n") } satisfies Call;
    }
    case "check": {
      use(ask.text);
      return [...service.getSyntacticDiagnostics(SCRIPT), ...service.getSemanticDiagnostics(SCRIPT)].filter((problem) => !local(problem)).map((problem): Problem => ({
        from: problem.start ?? 0, to: (problem.start ?? 0) + (problem.length ?? 0),
        message: ts.flattenDiagnosticMessageText(problem.messageText, "\n"),
        severity: problem.category === ts.DiagnosticCategory.Error ? "error" : problem.category === ts.DiagnosticCategory.Warning ? "warning" : "info",
      }));
    }
  }
}

self.onmessage = (event: MessageEvent<Ask>) => {
  let reply: Answer;
  try { reply = { id: event.data.id, result: answer(event.data) }; } catch (error) { reply = { id: event.data.id, error: (error as Error).message }; }
  self.postMessage(reply);
};
