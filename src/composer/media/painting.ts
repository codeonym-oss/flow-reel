// Paints the pages of cards and overlays several at a time, a long one in parts.
import { availableParallelism } from "node:os";
import type { CardPainter, PaintRequest } from "../ports.ts";

/** How many pages are painted at once, each by a browser of its own. */
const PAINTERS = Math.max(1, Math.min(4, Math.floor(availableParallelism() / 2)));
/** The most frames painted in one go. */
const PART_FRAMES = 240;

/** Paints every request; resolves, for each, to the file that shows each of its frames. */
export async function paintAll(painter: CardPainter, requests: readonly (PaintRequest & { name: string })[]): Promise<string[][]> {
  const shown = requests.map((): string[] => []);
  const parts = requests.flatMap((request, index) => Array.from({ length: Math.ceil(request.times.length / PART_FRAMES) }, (_, i) => ({ request, index, from: i * PART_FRAMES })));
  let next = 0;
  let failed = false;
  const lanes = await Promise.allSettled(Array.from({ length: Math.min(PAINTERS, parts.length) }, async () => {
    const canvas = await painter.open();
    try {
      while (next < parts.length && !failed) {
        const { request, index, from } = parts[next++];
        const files = await canvas.paint({ ...request, times: request.times.slice(0, from + PART_FRAMES), from })
          .catch((error: Error) => { throw new Error(`${request.name}: ${error.message}`); });
        files.forEach((file, i) => { shown[index][from + i] = request.frame(file); });
      }
    } catch (error) {
      failed = true;
      throw error;
    } finally { await canvas.close(); }
  }));
  for (const lane of lanes) if (lane.status === "rejected") throw lane.reason;
  return shown;
}
