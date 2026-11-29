// `locator.redact()`: covers elements in the page itself, before anything captures it (story GH-110 decision 006,
// GH-225 decision 001). Each element a redacted locator matches is marked with an attribute that a style sheet covers;
// the page asks for its elements to be marked again whenever it changes, and a new document, or an element added to one,
// stays hidden until they are.
import type { Frame, Locator, Page } from "playwright";

export type RedactStyle = "block" | "blur";

/** The attribute that marks a covered element, and its value: the cover's style. */
export const REDACTED = "data-flow-reel-redact";
const BINDING = "__flowReelRedact";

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
function watchDocument([attribute, binding, hidden]: [string, string, boolean]) {
  const win = window as unknown as Record<string, unknown> & { [key: string]: (() => Promise<void>) | boolean | undefined };
  if (win.__flowReelWatching) return;
  win.__flowReelWatching = true;
  const root = document.documentElement;
  const sheet = document.createElement("style");
  // A block is black over the element and all inside it; a blur leaves its shape.
  const pending = `${attribute}-pending`;
  sheet.textContent = `[${attribute}="block"]{filter:brightness(0)!important;background:#000!important;caret-color:transparent!important}`
    + `[${attribute}="blur"]{filter:blur(14px)!important}[${pending}]{visibility:hidden!important}`;
  const cloak = document.createElement("style");
  cloak.textContent = "html{visibility:hidden!important}";
  root.append(sheet, ...(hidden ? [cloak] : []));
  let asking = false;
  let again = false;
  // Elements added since the last marking: hidden until the marking that follows them is done.
  let added: Element[] = [];
  const ask = async () => {
    if (asking) { again = true; return; }
    asking = true;
    const these = added;
    added = [];
    try { await (win[binding] as () => Promise<void>)(); } catch { /* the page is going away */ }
    cloak.remove();
    for (const element of these) element.removeAttribute(pending);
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
        if (node instanceof Element) { node.setAttribute(pending, ""); added.push(node); }
      }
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
  const covered: { locator: Locator; style: RedactStyle }[] = [];
  let marking = Promise.resolve();
  const markAll = () => (marking = marking.then(async () => {
    for (const { locator, style } of covered) await locator.evaluateAll(mark, [REDACTED, style] as [string, RedactStyle]).catch(() => {});
  }));
  let watching: Promise<void> | undefined;
  const watch = () => watching ??= (async () => {
    await page.exposeBinding(BINDING, () => markAll());
    await page.addInitScript(watchDocument, [REDACTED, BINDING, true] as [string, string, boolean]);
    await Promise.all(page.frames().map((frame: Frame) => frame.evaluate(watchDocument, [REDACTED, BINDING, false] as [string, string, boolean]).catch(() => {})));
  })();
  return {
    async add(locator: Locator, options: unknown) {
      covered.push({ locator, style: redactStyle(options) });
      await watch();
      await markAll();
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
