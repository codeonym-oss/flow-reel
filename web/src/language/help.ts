// The script editor's help (GH-259): completion with each word's docs, hovers, the call being typed (GH-304) and
// errors as the person types, from the language service in its worker. The worker, and the megabytes it reads, load when an editor first asks.
import { type Completion as Offered, type CompletionContext, type CompletionResult, autocompletion } from "@codemirror/autocomplete";
import { type Diagnostic, linter, lintGutter } from "@codemirror/lint";
import { type Extension, StateEffect, StateField } from "@codemirror/state";
import { EditorView, type Tooltip, ViewPlugin, type ViewUpdate, hoverTooltip, keymap, showTooltip } from "@codemirror/view";
import type { Answer, Ask, Call, Completion, Hover, Problem } from "./protocol.ts";

type Question = Ask extends infer A ? A extends { id: number } ? Omit<A, "id"> : never : never;

let worker: Worker | undefined;
let next = 0;
const waiting = new Map<number, { done: (value: unknown) => void; fail: (error: Error) => void }>();

function ask<T>(question: Question): Promise<T> {
  if (!worker) {
    worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = (event: MessageEvent<Answer>) => {
      const one = waiting.get(event.data.id);
      waiting.delete(event.data.id);
      if (one) "error" in event.data ? one.fail(new Error(event.data.error)) : one.done(event.data.result);
    };
  }
  const id = ++next;
  return new Promise<T>((done, fail) => {
    waiting.set(id, { done: done as (value: unknown) => void, fail });
    worker!.postMessage({ ...question, id });
  });
}

const KINDS: Record<string, string> = {
  method: "method", function: "function", property: "property", var: "variable", let: "variable", const: "constant",
  class: "class", interface: "interface", type: "type", enum: "enum", keyword: "keyword", module: "namespace", parameter: "variable",
};

function explained(at: number, name: string): () => Promise<Node | null> {
  return async () => {
    const details = await ask<{ signature: string; docs: string } | null>({ kind: "explain", at, name });
    return details ? card(details.signature, details.docs) : null;
  };
}

function card(signature: string, docs: string): HTMLElement {
  const box = document.createElement("div");
  box.className = "cm-help";
  const code = document.createElement("pre");
  code.textContent = signature;
  box.append(code);
  if (docs) {
    const text = document.createElement("p");
    text.textContent = docs;
    box.append(text);
  }
  return box;
}

async function complete(context: CompletionContext): Promise<CompletionResult | null> {
  const word = context.matchBefore(/[\w$]*/);
  const after = context.matchBefore(/[.\w$]$/);
  if (!context.explicit && !after) return null;
  const at = context.pos;
  const found = await ask<Completion[]>({ kind: "complete", text: context.state.doc.toString(), at });
  if (context.aborted || !found.length) return null;
  const options: Offered[] = found.map((entry) => ({
    label: entry.name, type: KINDS[entry.kind] ?? "text", boost: -Number.parseInt(entry.sortText, 10) || 0,
    ...(entry.insertText ? { apply: entry.insertText } : {}), info: explained(at, entry.name),
  }));
  return { from: word?.from ?? at, options, validFor: /^[\w$]*$/ };
}

const help = hoverTooltip(async (view, at) => {
  const found = await ask<Hover | null>({ kind: "hover", text: view.state.doc.toString(), at });
  if (!found || !found.signature) return null;
  return { pos: found.from, end: found.to, above: true, create: () => ({ dom: card(found.signature, found.docs) }) };
});

/** The call's signature with the parameter being typed in bold, then their docs. */
function callCard({ signature, active, docs }: Call): HTMLElement {
  const box = card("", docs);
  const code = box.querySelector("pre")!;
  if (!active) code.textContent = signature;
  else {
    const typing = document.createElement("b");
    typing.textContent = signature.slice(...active);
    code.append(signature.slice(0, active[0]), typing, signature.slice(active[1]));
  }
  return box;
}

const showCall = StateEffect.define<Tooltip | null>();
/** The hint over the call the caret is in, kept where it was as text is typed before it. */
const callHint = StateField.define<Tooltip | null>({
  create: () => null,
  update(hint, transaction) {
    for (const effect of transaction.effects) if (effect.is(showCall)) return effect.value;
    return hint && transaction.docChanged ? { ...hint, pos: transaction.changes.mapPos(hint.pos) } : hint;
  },
  provide: (field) => showTooltip.from(field),
});

/** Asks which call the caret is in, a moment after each edit or move; only the latest answer is shown. */
const calls = ViewPlugin.fromClass(class {
  timer = 0;
  asked = 0;
  gone = false;
  constructor(readonly view: EditorView) {}
  update(update: ViewUpdate) {
    if (!update.docChanged && !update.selectionSet) return;
    clearTimeout(this.timer);
    this.timer = window.setTimeout(() => void this.look(), 150);
  }
  async look() {
    const { state } = this.view;
    const caret = state.selection.main;
    const asked = ++this.asked;
    const found = caret.empty ? await ask<Call | null>({ kind: "call", text: state.doc.toString(), at: caret.head }).catch(() => null) : null;
    if (this.gone || asked !== this.asked) return;
    if (!found && !this.view.state.field(callHint)) return;
    this.view.dispatch({ effects: showCall.of(found ? { pos: caret.head, above: true, create: () => ({ dom: callCard(found) }) } : null) });
  }
  destroy() { this.gone = true; clearTimeout(this.timer); }
});

const hideCall = keymap.of([{ key: "Escape", run: (view) => {
  if (!view.state.field(callHint)) return false;
  view.dispatch({ effects: showCall.of(null) });
  return true;
} }]);

const problems = linter(async (view) => {
  const found = await ask<Problem[]>({ kind: "check", text: view.state.doc.toString() });
  const length = view.state.doc.length;
  return found.map((one): Diagnostic => ({ from: Math.min(one.from, length), to: Math.min(Math.max(one.to, one.from), length), severity: one.severity, message: one.message }));
}, { delay: 400 });

const look = EditorView.theme({
  ".cm-tooltip": { backgroundColor: "var(--sheet)", color: "var(--ink)", border: "1px solid var(--rule)", borderRadius: "8px", boxShadow: "0 18px 40px -16px #0008" },
  ".cm-tooltip-autocomplete > ul": { fontFamily: "var(--mono)", fontSize: "12.5px", maxHeight: "16em" },
  ".cm-tooltip-autocomplete > ul > li[aria-selected]": { backgroundColor: "var(--now-soft)", color: "var(--ink)" },
  ".cm-completionDetail": { color: "var(--ink-3)" },
  ".cm-help": { maxWidth: "520px", padding: "8px 10px", font: "12.5px/1.5 var(--ui)" },
  ".cm-help pre": { margin: 0, font: "12px/1.5 var(--mono)", whiteSpace: "pre-wrap" },
  ".cm-help pre b": { color: "var(--now)", fontWeight: "700" },
  ".cm-help p": { margin: "6px 0 0", color: "var(--ink-2)", whiteSpace: "pre-wrap" },
  ".cm-diagnostic": { font: "12.5px/1.5 var(--ui)", padding: "6px 10px" },
  ".cm-diagnostic-error": { borderLeftColor: "var(--fail)" },
  ".cm-lintRange-error": { backgroundImage: "none", textDecoration: "underline wavy var(--fail)", textUnderlineOffset: "3px" },
  ".cm-lintRange-warning": { backgroundImage: "none", textDecoration: "underline wavy var(--now)", textUnderlineOffset: "3px" },
  ".cm-gutter-lint": { width: "10px" },
});

/** Completion, hovers, the call being typed and errors for a script (GH-259, GH-304). */
export const scriptHelp: Extension = [autocompletion({ override: [complete], activateOnTyping: true }), help, callHint, calls, hideCall, problems, lintGutter(), look];
