// The script editor (GH-258, GH-257 decision 003): CodeMirror, highlighted as TypeScript in the studio's colours, with
// the lines changed since the reel marked as the read-only view marked them.
import { closeBrackets, closeBracketsKeymap } from "@codemirror/autocomplete";
import { defaultKeymap, history, historyKeymap, indentWithTab } from "@codemirror/commands";
import { javascript } from "@codemirror/lang-javascript";
import { HighlightStyle, bracketMatching, indentOnInput, indentUnit, syntaxHighlighting } from "@codemirror/language";
import { highlightSelectionMatches, searchKeymap } from "@codemirror/search";
import { EditorState, type Extension, RangeSet, StateEffect, StateField, Transaction } from "@codemirror/state";
import { Decoration, type DecorationSet, EditorView, drawSelection, highlightActiveLine, keymap, lineNumbers } from "@codemirror/view";
import { tags } from "@lezer/highlight";

const colours = HighlightStyle.define([
  { tag: [tags.keyword, tags.controlKeyword, tags.moduleKeyword, tags.operatorKeyword], color: "var(--ink)", fontWeight: "600" },
  { tag: [tags.string, tags.special(tags.string), tags.regexp], color: "var(--run-ink)" },
  { tag: [tags.comment, tags.lineComment, tags.blockComment], color: "var(--ink-3)", fontStyle: "italic" },
  { tag: [tags.number, tags.bool, tags.null], color: "var(--now)" },
  { tag: [tags.function(tags.variableName), tags.function(tags.propertyName)], color: "var(--ink)" },
  { tag: [tags.propertyName, tags.variableName, tags.typeName, tags.className], color: "var(--ink-2)" },
  { tag: tags.invalid, color: "var(--fail)" },
]);

const look = EditorView.theme({
  "&": { font: "12.5px/1.75 var(--mono)", color: "var(--ink)", backgroundColor: "transparent", maxHeight: "70vh" },
  "&.cm-focused": { outline: "none" },
  ".cm-scroller": { fontFamily: "var(--mono)", lineHeight: "1.75" },
  ".cm-content": { padding: "10px 0", caretColor: "var(--ink)" },
  ".cm-gutters": { backgroundColor: "transparent", color: "var(--ink-3)", border: "none" },
  ".cm-lineNumbers .cm-gutterElement": { minWidth: "30px", padding: "0 14px 0 0" },
  ".cm-activeLine": { backgroundColor: "var(--glass)" },
  ".cm-cursor": { borderLeftColor: "var(--ink)" },
  ".cm-selectionBackground, &.cm-focused .cm-selectionBackground": { backgroundColor: "var(--now-soft) !important" },
  ".cm-changed": { boxShadow: "inset 3px 0 0 var(--now)", backgroundColor: "var(--now-soft)" },
  ".cm-searchMatch": { backgroundColor: "var(--now-soft)", outline: "1px solid var(--now)" },
  ".cm-panels": { backgroundColor: "var(--sheet)", color: "var(--ink)", borderColor: "var(--rule)" },
});

const changedLine = Decoration.line({ class: "cm-changed" });
const markChanged = StateEffect.define<number[]>();
/** The lines changed since the reel: set from the server, then moved with the person's edits. */
const changedField = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(marks, transaction) {
    let next = marks.map(transaction.changes);
    for (const effect of transaction.effects) {
      if (!effect.is(markChanged)) continue;
      const { doc } = transaction.state;
      next = RangeSet.of(effect.value.filter((n) => n <= doc.lines).map((n) => changedLine.range(doc.line(n).from)), true);
    }
    return next;
  },
  provide: (field) => EditorView.decorations.from(field),
});

export interface Editor {
  view: EditorView;
  /** Replaces the whole text, as loaded from the file, and its changed lines. */
  load(text: string, changed: number[]): void;
  text(): string;
}

/** An editor in `parent`; `onEdit` after each change the person makes, `onSave` on Ctrl+S (or ⌘S). */
export function createEditor(parent: HTMLElement, label: string, onEdit: () => void, onSave: () => void, more: Extension[] = []): Editor {
  const view = new EditorView({
    parent,
    state: EditorState.create({
      extensions: [
        lineNumbers(), history(), drawSelection(), highlightActiveLine(), indentOnInput(), bracketMatching(), closeBrackets(),
        highlightSelectionMatches(), indentUnit.of("  "), EditorState.tabSize.of(2),
        javascript({ typescript: true }), syntaxHighlighting(colours), look, changedField,
        keymap.of([{ key: "Mod-s", preventDefault: true, run: () => { onSave(); return true; } }, indentWithTab,
          ...closeBracketsKeymap, ...defaultKeymap, ...historyKeymap, ...searchKeymap]),
        EditorView.updateListener.of((update) => { if (update.docChanged && update.transactions.some((t) => t.isUserEvent("input") || t.isUserEvent("delete") || t.isUserEvent("move") || t.isUserEvent("undo") || t.isUserEvent("redo"))) onEdit(); }),
        EditorView.contentAttributes.of({ "aria-label": label }),
        ...more,
      ],
    }),
  });
  return {
    view,
    load(text, changed) {
      const same = view.state.doc.toString() === text;
      view.dispatch({ ...(same ? {} : { changes: { from: 0, to: view.state.doc.length, insert: text } }), effects: markChanged.of(changed),
        annotations: Transaction.addToHistory.of(false) });
    },
    text: () => view.state.doc.toString(),
  };
}
