# GH-153 implementation

## Read first

- `web/src/app.tsx`: the side bar and the top bar.
- `web/src/workspaces.tsx`: `Add` (moves to the switcher), the cards and runs to filter.
- `web/src/scripts.tsx`: picks a workspace from the path; without one it uses the chosen project.
- `web/src/data.ts` (`usePolled`, `isGoing`), `web/src/studio.css`.

## Steps

1. `web/src/shell.ts`: `going(runs, workspace?)`, the run the pill shows and how many wait; pure.
   → check: `test/unit/studio-shell.test.ts` passes.
2. `web/src/project.ts`: `useProject()` over local storage, shared by every component through an event.
   → check: picking a project in one place updates the others; a reload keeps it.
3. `web/src/switcher.tsx`: the menu (All projects, each workspace, a missing folder marked) and `Add` moved from
   `workspaces.tsx`. → check: adding with and without init works from the menu.
4. `app.tsx`: the switcher, the pill, the theme switch in the top bar. → check: a run started from a terminal shows in
   the pill within 2 seconds, on every screen, and goes when it ends.
5. Scripts follows the chosen project. → check: with a project chosen,
   `/scripts` opens its scripts.

## Tests

- Unit: `going` (none, one, several going on, waiting counted, another project ignored).
- By hand in the studio: dark, light, keyboard (the menu opens with Enter and closes with Escape), 390 px wide.

## Risks

- The menu must close on Escape and on a click outside, and keep focus in order.
