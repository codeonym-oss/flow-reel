# The studio's shell: four places and the running run

## Problem

The side bar lists the GH-109 screens (Workspaces, Scripts, Run, Reel). A person has to visit Workspaces to pick a
project, and sees a run going only on the Run screen.

## Change

- The side bar's final order: Home, Reels, Runs, and Settings at the bottom (disabled until GH-111).
- The top bar: a project switcher (the workspaces, "All projects", "Add a project" by path, with init), the running run
  as a pill (script, phase, time it has run, how many wait; decision 002) that opens it, and the light and dark switch.
- Adding a project and the missing-folder message move into the switcher (story decision 003); the Workspaces screen
  stays until Home removes it (decision 003, story decision 007).
- The side bar lists the places that exist: Scripts, Run and Reel stay until the tickets that replace them remove them,
  and each later ticket adds its own place.

## Done when

- Picking a project in the switcher filters every page; "All projects" shows them all; the choice survives a reload.
- A project can be added from its path, with init, from the switcher.
- A run started in a terminal appears in the pill within 2 seconds, on any page, and the pill goes when it ends.
- Light and dark, keyboard, phone to desktop widths.

## Settled in the ticket pass

- The chosen project is kept in the browser (decision 001); the pill polls `/api/runs` (decision 002).
