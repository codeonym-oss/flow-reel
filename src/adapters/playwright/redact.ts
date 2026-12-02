// `locator.redact()`: covers elements in the page itself, before anything captures it (story GH-110 decision 006,
// GH-225 decision 001). Each element a redacted locator matches is marked with an attribute that a style sheet covers;
// the page asks for its elements to be marked again whenever it changes, and a new document, or an element added to one,
// stays hidden until they are. While a cover's locator matches by text, an element whose text changes is too.
import type { Frame, Locator, Page } from "playwright";

export type RedactStyle = "block" | "blur";

/** The attribute that marks a covered element, and its value: the cover's style. */
export const REDACTED = "data-flow-reel-redact";
const BINDING = "__flowReelRedact";
const BY_TEXT = "__flowReelByText";

// The attributes a text or name locator reads: a change to one can make an element match.
const NAMING = ["aria-label", "aria-labelledby", "title", "alt", "placeholder", "role"];

/**
 * Whether a locator, by its description, can come to match an element when that element's text or name changes
 * (GH-225 decision 004). Only the forms that can't are read as such: a test id, a role without a name, a CSS locator
 * without text, a frame and a position; any other description, or one the script gave, counts as matching by text.
 */
export function matchesByText(description: string): boolean {
  const parts = description.match(/\w+\((?:[^()'"`]|'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"|`[^`]*`|\([^()]*\))*\)/g) ?? [];
  if (parts.join(".") !== description) return true;
  return !parts.every((part) => {
    const [, word, args] = /^(\w+)\(([\s\S]*)\)$/.exec(part)!;
    if (["getByTestId", "frameLocator", "contentFrame", "first", "last", "nth"].includes(word)) return true;
    if (word === "getByRole") return !/\bname\b/.test(args);
    if (word === "locator") return !/text|\{|internal:(label|role|attr)/i.test(args);
    return false;
  });
}

/** A redaction's settings; throws what is wrong. */
export function redactStyle(options: unknown): RedactStyle {
  if (options === undefined) return "block";
  if (typeof options !== "object" || options === null) throw new Error("redact()'s options must be an object");
  const unknown = Object.keys(options).find((key) => key !== "style");
  if (unknown) throw new Error(`redact(): unknown option "${unknown}"; it takes style`);
  const { style = "block" } = options as { style?: unknown };
  if (style !== "block" && style !== "blur") throw new Error('redact(): style must be "block" or "blur"');
  return style;
}

/** In each document: the covers, and a watch that asks for marking whenever the page changes. `hidden`, the document
 * shows nothing until its elements are marked. Runs in the page. */
function watchDocument([attribute, binding, hidden, byText, naming]: [string, string, boolean, string, string[]]) {
  const win = window as unknown as Record<string, unknown>;
  if (win.__flowReelWatching) return;
  win.__flowReelWatching = true;
  const root = document.documentElement;
  const sheet = document.createElement("style");
  // A block is black over the element and all inside it; a blur leaves its shape.
  const pending = `${attribute}-pending`;
  // An editable element (a code editor) reads its own DOM back, and takes a change to it for an edit (GH-308): what waits
  // inside one is hidden by a highlight, which changes nothing in the DOM, instead of an attribute.
  const waiting = typeof Highlight === "function" && CSS.highlights ? new Highlight() : undefined;
  if (waiting) CSS.highlights.set(pending, waiting);
  sheet.textContent = `[${attribute}="block"]{filter:brightness(0)!important;background:#000!important;caret-color:transparent!important}`
    + `[${attribute}="blur"]{filter:blur(14px)!important}[${pending}]{visibility:hidden!important}`
    + `::highlight(${pending}){color:transparent!important;text-shadow:none!important;text-decoration:none!important}`;
  const cloak = document.createElement("style");
  cloak.textContent = "html{visibility:hidden!important}";
  root.append(sheet, ...(hidden ? [cloak] : []));
  let asking = false;
  let again = false;
  // Elements added or changed since the last marking: hidden until the marking that follows them is done. Each entry
  // shows its element again.
  let added: (() => void)[] = [];
  const hide = (element: Element) => {
    if (waiting && element instanceof HTMLElement && element.isContentEditable) {
      const range = new Range();
      range.selectNodeContents(element);
      waiting.add(range);
      added.push(() => waiting.delete(range));
    } else {
      element.setAttribute(pending, "");
      added.push(() => element.removeAttribute(pending));
    }
  };
  const ask = async () => {
    if (asking) { again = true; return; }
    asking = true;
    const these = added;
    added = [];
    try { win[byText] = await (win[binding] as () => Promise<boolean>)(); } catch { /* the page is going away */ }
    cloak.remove();
    for (const show of these) show();
    asking = false;
    if (again) { again = false; void ask(); }
  };
  // Mutations are seen before the page paints them.
  new MutationObserver((changes) => {
    let changed = false;
    for (const change of changes) {
      if (change.attributeName === attribute || change.attributeName === pending) continue;
      changed = true;
      for (const node of change.addedNodes) {
        if (node instanceof Element) hide(node);
      }
      // An element whose text or name changed, while a cover matches by text, is hidden until marked too.
      if (!win[byText]) continue;
      const textChanged = change.type === "characterData"
        || change.type === "childList" && [...change.addedNodes, ...change.removedNodes].some((node) => node.nodeType === Node.TEXT_NODE)
        || change.type === "attributes" && naming.includes(change.attributeName!);
      const element = change.target instanceof Element ? change.target : change.target.parentElement;
      if (textChanged && element && !element.closest(`[${attribute}],[${pending}]`)) hide(element);
    }
    if (changed) void ask();
  }).observe(document, { subtree: true, childList: true, attributes: true, characterData: true });
  void ask();
}

/** Marks the elements a locator matches, in their own frames. Runs in the page. */
function mark(elements: Element[], [attribute, style]: [string, RedactStyle]) {
  for (const element of elements) if (element.getAttribute(attribute) !== style) element.setAttribute(attribute, style);
}

/** The page's redactions: `add` covers a locator's elements for the rest of the run. */
export function redactions(page: Page) {
  const covered: { locator: Locator; style: RedactStyle; byText: boolean }[] = [];
  let marking = Promise.resolve();
  // Resolves to whether a cover matches by text, which the page keeps.
  const markAll = () => (marking = marking.then(async () => {
    for (const { locator, style } of covered) await locator.evaluateAll(mark, [REDACTED, style] as [string, RedactStyle]).catch(() => {});
  })).then(() => covered.some(({ byText }) => byText));
  const settings = (hidden: boolean) => [REDACTED, BINDING, hidden, BY_TEXT, NAMING] as [string, string, boolean, string, string[]];
  let watching: Promise<void> | undefined;
  const watch = () => watching ??= (async () => {
    await page.exposeBinding(BINDING, () => markAll());
    await page.addInitScript(watchDocument, settings(true));
    await Promise.all(page.frames().map((frame: Frame) => frame.evaluate(watchDocument, settings(false)).catch(() => {})));
  })();
  return {
    async add(locator: Locator, options: unknown) {
      const byText = matchesByText(locator.toString());
      covered.push({ locator, style: redactStyle(options), byText });
      await watch();
      const anyByText = await markAll();
      // The documents already watching learn it now, not at their next change.
      if (byText) {
        await Promise.all(page.frames().map((frame: Frame) => frame.evaluate(([key, value]) => {
          (window as unknown as Record<string, unknown>)[key] = value;
        }, [BY_TEXT, anyByText] as [string, boolean]).catch(() => {})));
      }
    },
  };
}

/** Whether typing into `element` shows: a password field or a covered one doesn't. Runs in the page. */
export function typedUnseen(element: Element | null): boolean {
  return element instanceof HTMLInputElement && element.type === "password" || !!element?.closest("[data-flow-reel-redact]");
}

/** `typedUnseen` for the focused element, which `page.keyboard` types into. Runs in the page. */
export function focusedUnseen(): boolean {
  const element = document.activeElement;
  return element instanceof HTMLInputElement && element.type === "password" || !!element?.closest("[data-flow-reel-redact]");
}
