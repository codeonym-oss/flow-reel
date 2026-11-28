// What the app showed as a step failed (GH-170): `failed/failed.json`, beside the page's picture.
export interface FailedPage {
  version: 1;
  /** The script, in the scripts folder. */
  script: string;
  /** The step that failed, from 0, with its comment and the line of its action; none when the script failed between steps. */
  step?: { index: number; comment?: string; line?: number };
  /** The target the step's action looked for, as Playwright names it. */
  target?: string;
  /** The elements of the target's role, when it was looked for by role, with their boxes in CSS pixels. */
  elements: { name: string; box: { x: number; y: number; width: number; height: number } }[];
  /** The picture's size, in CSS pixels: the viewport. */
  viewport: [number, number];
  message: string;
}
