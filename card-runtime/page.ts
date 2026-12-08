// What every card runtime entry shares: the card's context, and when its build runs (GH-245 decision 003).
import { beatSpans } from "../src/composer/cards/beats.ts";

export interface CardContext {
  props: Record<string, unknown>;
  theme: { bg: string; surface: string; line: string; fg: string; muted: string; accent: string; onAccent: string };
  durationMs: number;
  /** How long the card's way in takes. */
  enterMs: number;
}

export const card = (window as unknown as { flowReel: CardContext }).flowReel;

/** Says when the page is ready to paint (GH-245 decision 004): the painter waits for the promise. */
export function ready(work: () => Promise<void>): void {
  (window as unknown as { flowReelReady: Promise<void> }).flowReelReady = work();
}

/** When a build of `count` parts runs: from the end of the way in to 60% of the card, at least 0.4 s long. */
export function buildTimes(count: number): { start: number; step: number; end: number } {
  const [{ start, end }] = beatSpans(undefined, card.durationMs, card.enterMs);
  return { start, end, step: count > 0 ? (end - start) / count : 0 };
}
