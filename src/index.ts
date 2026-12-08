// The public API a script imports (GH-27 decisions 001 and 008; GH-30 decisions 001-005; GH-32 decisions 001-006;
// GH-61; the cards, GH-76 decisions 001-008).
import type { Locator, Page } from "playwright";
import type { Sound } from "./composer/schema/events.ts";
import type { FlashOptions, SkipOptions, ZoomInOptions, ZoomOutOptions } from "./composer/effects.ts";
export { Sounds, type Sound } from "./composer/schema/events.ts";
export type { FlashOptions, SkipOptions, ZoomInOptions, ZoomOutOptions } from "./composer/effects.ts";
export type { Brand, BrandFonts, ThemeName, Transition } from "./composer/cards/brand.ts";
import type { CardOptions } from "./composer/cards/words.ts";
import type { OverlayOptions } from "./composer/cards/overlays.ts";
export type { CardOptions } from "./composer/cards/words.ts";
export type { OverlayOptions } from "./composer/cards/overlays.ts";

/** A callout's options: a second, quieter line under its words. */
export interface CalloutOptions extends OverlayOptions {
  detail?: string;
}
/** A lower third: a title, and a line under it, in a bar at the bottom left of the screen. */
export interface LowerThird extends OverlayOptions {
  title: string;
  subtitle?: string;
}

/** A title card that opens the reel: a kicker above the title, a subtitle below, the brand's logo. */
export interface IntroCard extends CardOptions {
  /** A short line above the title, in the accent colour, such as the product and its version. */
  kicker?: string;
  title: string;
  subtitle?: string;
  /** `left` (the default) or `center`. */
  layout?: "left" | "center";
}
/** A card that opens a part of the reel, numbered by itself: "Chapter 02 / 03". */
export interface ChapterCard extends CardOptions {
  title: string;
  subtitle?: string;
}
/** A card that lists what a feature does, with a checkmark each, beside a screenshot in a browser window. */
export interface FeatureCard extends CardOptions {
  kicker?: string;
  title: string;
  /** One to five short lines. */
  points: string[];
  /** A screenshot (PNG, JPEG, WebP or SVG in the script's folder), shown in a browser window. */
  image?: string;
  /** Where the screenshot goes: `right` (the default) or `left`. */
  imageSide?: "right" | "left";
}
/** What `card.image` shows around the image. */
export interface ImageCard extends CardOptions {
  kicker?: string;
  title?: string;
  /** A line under the title. */
  caption?: string;
  /** `browser` (the default) puts the image in a browser window, `phone` in a phone beside the words, `none` alone. */
  frame?: "browser" | "phone" | "none";
  /** `cover` (the default) fills the frame and crops; `contain` shows the whole image. */
  fit?: "cover" | "contain";
  /** The address shown in the browser window's bar. */
  url?: string;
}
/** A before and after: the second image wipes in over the first, and they stay split down the middle. */
export interface CompareCard extends CardOptions {
  /** The image before (PNG, JPEG, WebP or SVG in the script's folder). */
  before: string;
  /** The image after. */
  after: string;
  kicker?: string;
  title?: string;
  /** The two images' labels; "Before" and "After" by default. */
  labels?: [before: string, after: string];
}
/**
 * Highlighted code, from the script (`code`) or a file in the scripts folder (`file`), revealed line by line or typed,
 * then with the `highlight`ed lines picked out. At most 40 lines are shown.
 */
export interface CodeCard extends CardOptions {
  /** The code itself; give this or `file`. */
  code?: string;
  /** A file in the scripts folder, relative to the script; its ending gives the language. */
  file?: string;
  /** One range of the file to show, such as `"10-30"`, numbered as in the file. */
  lines?: string | number | number[];
  /** Shiki's name for it, such as `"ts"`, `"python"`, `"rust"`, `"shell"` or `"text"`. */
  language?: string;
  /** The window's tab; the file's name by default. */
  label?: string;
  /** The lines to pick out once it is shown: `"4-6,9"`, `5` or `[4, 5]`. */
  highlight?: string | number | number[];
  /** `"lines"` one after another (the default), `"type"` as if typed, or `"none"`: all at once. */
  reveal?: "lines" | "type" | "none";
  kicker?: string;
  title?: string;
}
/**
 * A Mermaid diagram, from the script (`diagram`) or a `.mmd` file in the scripts folder (`file`), drawn in the card's
 * theme and built part by part in reading order. A syntax error throws where it is called, with Mermaid's message.
 */
export interface DiagramCard extends CardOptions {
  /** The diagram's Mermaid source; give this or `file`. */
  diagram?: string;
  /** A Mermaid file in the scripts folder, relative to the script. */
  file?: string;
  /** `"build"` part by part (the default), or `"none"`: whole from the start. */
  reveal?: "build" | "none";
  /**
   * The diagram told part by part, for a flowchart or a sequence diagram: each beat builds the source's lines up to its
   * `through` (counted from 1, the diagram's first line) while its sentence is said, and the last beat the rest. Each
   * beat is a step of its own, like a comment's, and the card stays until the last one is said.
   */
  beats?: { through?: number; say: string }[];
  kicker?: string;
  title?: string;
}
/**
 * TeX formulas, from the script (`formula`) or a `.tex` file in the scripts folder (`file`), drawn by KaTeX in the card's
 * theme; a blank line starts the next formula, up to six. TeX KaTeX can't read throws where it is called, with its message.
 */
export interface FormulaCard extends CardOptions {
  /** The TeX, as in `"E = mc^2"`; give this or `file`. */
  formula?: string;
  /** A TeX file in the scripts folder, relative to the script. */
  file?: string;
  /** `"build"` one formula after another (the default), or `"none"`: all from the start. */
  reveal?: "build" | "none";
  kicker?: string;
  title?: string;
}
/**
 * A bar, line or donut chart from the script's data, in the card's theme, grown as the card plays, its values labelled.
 * Several series get a legend; a donut takes one series and shows each label's share.
 */
export interface ChartCard extends CardOptions {
  kind: "bar" | "line" | "donut";
  /** What each value is of: the bars' or points' names, or the donut's slices. Up to 24. */
  labels: string[];
  /** Up to six, each with as many values as labels; with several, each needs a name. */
  series: { name?: string; values: number[] }[];
  /** Written after each value: `"ms"` gives "490 ms", `"%"` gives "40%". */
  unit?: string;
  /** `"grow"` (the default), or `"none"`: whole from the start. */
  reveal?: "grow" | "none";
  kicker?: string;
  title?: string;
}
/**
 * A table: a header and up to ten rows of text or numbers. A column of numbers aligns right; `highlight` marks a row.
 */
export interface TableCard extends CardOptions {
  /** The header: two to six texts. */
  columns: string[];
  /** Up to ten, each with a cell for every column: text, or a number (shown as `1,234.5`). */
  rows: (string | number)[][];
  /** A row's number, from 1, marked in the accent. */
  highlight?: number;
  /** `"rows"` one after another (the default), or `"none"`: all from the start. */
  reveal?: "rows" | "none";
  kicker?: string;
  title?: string;
}
/** A terminal session the script writes: each command typed after the prompt, then its output. At most 24 rows. */
export interface TerminalCard extends CardOptions {
  /** In order: `{ command: "npm install flow-reel" }` is typed, `{ output: "added 12 packages" }` appears. */
  lines: ({ command: string } | { output: string })[];
  /** Before each command; `"$"` by default. */
  prompt?: string;
  /** The window's tab, such as `"zsh"`. */
  label?: string;
  /** `"type"` (the default), or `"none"`: the whole session from the start. */
  reveal?: "type" | "none";
  kicker?: string;
  title?: string;
}
/** What someone said, and who: the longer the quote, the smaller its words. */
export interface QuoteCard extends CardOptions {
  quote: string;
  author?: string;
  /** Under the author, such as "Head of support, Orbit". */
  role?: string;
  /** The author's picture, shown round: a PNG, JPEG, WebP or SVG in the script's folder, relative to the script. */
  image?: string;
}
/** A process, step by step: numbered on a line that draws itself, each step showing as the line reaches it. */
export interface StepsCard extends CardOptions {
  /** Two to six short texts, in order. */
  steps: string[];
  /** `"steps"` one after another (the default), or `"none"`: all from the start. */
  reveal?: "steps" | "none";
  /**
   * One sentence per step, said as the step lights up. Each beat is a step of its own, like a comment's, and the card
   * stays until the last one is said.
   */
  beats?: string[];
  kicker?: string;
  title?: string;
}
/** A card that closes the reel: the title, a link to go to, and a few more links. */
export interface OutroCard extends CardOptions {
  title: string;
  /** Shown as a button, such as "orbit.dev/views". */
  url?: string;
  /** Up to four more, shown quietly under it. */
  links?: string[];
}
/** What `card.custom` passes to the page: `data-prop` elements show them, and `window.flowReel.props` holds them. */
export type CardProps = Record<string, CardProp>;
export type CardProp = string | number | boolean | null | CardProp[] | { [key: string]: CardProp };

/**
 * Cards: each is inserted into the reel where the script awaits it. The app stops on its frame, the card plays with a
 * transition in and out, and the app resumes where it left. A card lasts 3 s, or until the comment before it has been
 * spoken; `ms` sets an exact length. Its look follows the `brand` in flow-reel.json.
 */
export interface Cards {
  /** A title card: `await card.intro({ kicker: "Orbit 2.4", title: "Saved views", subtitle: "…" })`. */
  intro(card: IntroCard): Promise<void>;
  /** A chapter card, numbered among the script's chapters: `await card.chapter({ title: "Save a view" })`. */
  chapter(card: ChapterCard): Promise<void>;
  /** What a feature does, point by point: `await card.feature({ title: "…", points: ["…", "…"], image: "shots/app.png" })`. */
  feature(card: FeatureCard): Promise<void>;
  /**
   * A picture, framed: `await card.image("shots/mobile.png", { title: "On your phone too", frame: "phone" })`. The
   * image is a PNG, JPEG, WebP or SVG in the script's folder, relative to the script.
   */
  image(image: string, card?: ImageCard): Promise<void>;
  /** A before and after: `await card.compare({ before: "shots/2.3.png", after: "shots/2.4.png", title: "…" })`. */
  compare(card: CompareCard): Promise<void>;
  /** Code, highlighted: `await card.code({ file: "snippets/save-view.ts", highlight: "4-6", title: "Saving a view" })`. */
  code(card: CodeCard): Promise<void>;
  /** A Mermaid diagram, built part by part: `await card.diagram({ file: "diagrams/checkout.mmd", title: "Checkout" })`. */
  diagram(card: DiagramCard): Promise<void>;
  /** TeX formulas, one after another: `await card.formula({ formula: "\\frac{n(n+1)}{2}", title: "The sum" })`. */
  formula(card: FormulaCard): Promise<void>;
  /** A chart: `await card.chart({ kind: "bar", labels: ["2.3", "2.4"], series: [{ values: [820, 490] }], unit: "ms" })`. */
  chart(card: ChartCard): Promise<void>;
  /** A terminal session: `await card.terminal({ lines: [{ command: "npm install flow-reel" }, { output: "added 12 packages" }] })`. */
  terminal(card: TerminalCard): Promise<void>;
  /** A table: `await card.table({ columns: ["Plan", "Seats", "Price"], rows: [["Free", 1, 0], ["Team", 10, 12]] })`. */
  table(card: TableCard): Promise<void>;
  /** What someone said: `await card.quote({ quote: "We cut our reporting time in half.", author: "Ana Ruiz", role: "Ops, Orbit" })`. */
  quote(card: QuoteCard): Promise<void>;
  /** A process: `await card.steps({ title: "Ship a release", steps: ["Merge", "Tag", "Publish"] })`. */
  steps(card: StepsCard): Promise<void>;
  /** A closing card: `await card.outro({ title: "Try saved views", url: "orbit.dev/views" })`. */
  outro(card: OutroCard): Promise<void>;
  /**
   * A card of your own: an HTML page in the script's folder, with its own CSS, JavaScript, images and fonts, drawn on
   * a frozen clock with the network off. `data-prop="name"` elements show `props.name`, `window.flowReel` holds the
   * props, the theme and the duration, and the flow-reel atoms (`fr-*` classes, `--fr-*` colours) are always there.
   * `await card.custom("cards/pricing.html", { plan: "Team", price: "$12" })`.
   */
  custom(page: string, props?: CardProps, options?: CardOptions): Promise<void>;
}

declare module "playwright-core" {
  interface Locator {
    /** Speaks `text` as this element's step: the step opens with the next action. */
    comment(text: string): Locator;
    /** Plays `sound` when this locator's next action happens. */
    sound(sound: Sound): Locator;
    /** Flashes the screen when this locator's next action happens. */
    flash(options?: FlashOptions): Locator;
    /** Zooms in on this element as the pointer heads for it; the zoom holds until `zoomOut`. */
    zoomIn(options?: ZoomInOptions): Locator;
    /** Zooms back out to the full screen after this locator's next action. */
    zoomOut(options?: ZoomOutOptions): Locator;
    /**
     * Spotlights this element with a bubble saying `text`, until the script's next action and through its step's
     * comment; the script waits `ms` (1.5 s by default) with it shown. Drawn on the app, so it moves with the camera.
     * `await page.getByTestId("chart").callout("The chart follows the filter", { detail: "…" })`.
     */
    callout(text: string, options?: CalloutOptions): Promise<void>;
    /** Spotlights this element alone, like `callout` without the bubble. */
    highlight(options?: OverlayOptions): Promise<void>;
    /**
     * Covers every element this locator matches, in its frame, for the rest of the run: a black block (the default)
     * or a blur, drawn in the page, so neither the reel, the live picture nor a still shows what is under it. What a
     * script types into it is kept only as a mask. Redact before the script's first action to cover it from the reel's
     * first frame: `await page.getByTestId("email").redact()`.
     */
    redact(options?: { style?: "block" | "blur" }): Promise<void>;
  }
}

export interface ScriptOptions {
  /** Where the script starts: the URL the agent used while exploring. */
  url: string;
  /** CSS pixels; the composer records at device scale 4/3. */
  viewport?: [width: number, height: number];
  /** False turns automatic zoom off; the cursor, the click ripple and `zoomIn` still work. True by default. */
  autoZoom?: boolean;
  /**
   * The page's date when the script starts, as an ISO date (`"2026-01-05"`, midnight UTC) or date and time
   * (`"2026-01-05T09:00:00Z"`); its clock runs on from there. Without it, the page has the computer's own clock.
   */
  date?: string;
  /**
   * Music under the whole reel: an audio file in the scripts folder, relative to the script, or `{ file, volume }` with
   * `volume` from 0 to 1 (1, its usual level, by default). It loops or is cut to the reel's length, fades in and out,
   * and goes down while a comment is spoken. `--no-sound` mutes it.
   */
  music?: string | { file: string; volume?: number };
}

export interface ScriptContext {
  page: Page;
  /** Speaks `text`. It opens a step, which starts with the next action; not awaited. */
  comment(text: string): void;
  /** Plays `sound` at this moment. */
  sound(sound: Sound): void;
  /** Flashes the screen at this moment. */
  flash(options?: FlashOptions): void;
  /** Zooms in on wherever the pointer is; the zoom holds until `zoomOut`, and automatic zoom waits meanwhile. */
  zoomIn(options?: ZoomInOptions): void;
  /** Zooms back out to the full screen. */
  zoomOut(options?: ZoomOutOptions): void;
  /**
   * @deprecated Replaced by `card.image()` in flow-reel 0.5: `await card.image("diagram.png", { frame: "none", ms: 3000 })`.
   * Calling it fails the compose with that hint.
   */
  showFrame(image: string, ms: number, options?: { fit?: "contain" | "cover"; background?: string }): Promise<void>;
  /**
   * Runs `fn` as one action, played `factor` times faster in the video (above 1, at most 16), with a "▶▶ ×N" badge in
   * the top-right corner. For waits: only actions, sounds, `flash` and zoom go inside; `comment`, a card and
   * another `speedUp` or a `skip` throw. A comment spoken over it keeps its normal speed.
   */
  speedUp(factor: number, fn: () => Promise<unknown>): Promise<void>;
  /**
   * Runs `fn` as one action, cut from the video: a card over the blurred last frame shows "38 s skipped" instead, for
   * at least 1.5 s or until the comment spoken over it ends. `label` replaces the words; `{duration}` in it shows the
   * length cut. The card follows the brand, as a clock ring (the default) or a bar along the bottom (`style: "bar"`).
   * For waits: only actions and sounds go inside, and nothing of them is seen or heard; `comment`, a card,
   * `flash`, zoom, `speedUp` and another `skip` throw.
   */
  skip(fn: () => Promise<unknown>, options?: SkipOptions): Promise<void>;
  /**
   * Shows a title bar at the bottom left of the screen, until the script's next action and through its step's
   * comment; the script waits `ms` (1.5 s by default) with it shown. `await lowerThird({ title: "Saved views" })`.
   */
  lowerThird(lowerThird: LowerThird): Promise<void>;
  /** The cards: `await card.intro({ title: "…" })`, `card.chapter`, `card.feature`, `card.image`, `card.compare`, `card.outro`, `card.custom`. */
  card: Cards;
  /**
   * Asks a person to do something only a person can, such as a login, a one-time code or a payment: the run holds with
   * `message` in the studio, and the recording stops until it goes on, so the reel shows none of it. Continue, the
   * `until` element appearing or the value typed for an `input` ends it; with `input`, it returns that value. It waits
   * `timeout` milliseconds (`limits.held` by default, or `"never"`): then `autoResolve: true` goes on, with `default`,
   * and otherwise the run stops. Unattended (`--unattended`), an `autoResolve` interrupt goes on at once and any other
   * fails.
   */
  interrupt: Interrupt;
}

/** The `interrupt` word's options; the combinations that can't go on by themselves are refused. */
export type InterruptOptions =
  | { until?: Locator; input?: undefined; default?: undefined; timeout?: number | "never"; autoResolve?: false }
  | { until?: undefined; input?: undefined; default?: undefined; timeout?: number; autoResolve: true }
  | { until?: Locator; input: "text" | "secret"; default?: string; timeout?: number | "never"; autoResolve?: false }
  | { until?: undefined; input: "text" | "secret"; default: string; timeout?: number; autoResolve: true };

export interface Interrupt {
  (message: string, options: InterruptOptions & { input: "text" | "secret" }): Promise<string>;
  (message: string, options?: InterruptOptions): Promise<void>;
}

export type ScriptBody = (context: ScriptContext) => Promise<void>;

export interface Script {
  /** The options, with their defaults; `date` and `music` stay optional: without a date the page has the real clock. */
  options: Required<Omit<ScriptOptions, "date" | "music">> & Pick<ScriptOptions, "date" | "music">;
  body: ScriptBody;
}

/** Describes a script; the composer composes it. */
export function script(options: ScriptOptions, body: ScriptBody): Script {
  return { options: { viewport: [1920, 1080], autoZoom: true, ...options }, body };
}
