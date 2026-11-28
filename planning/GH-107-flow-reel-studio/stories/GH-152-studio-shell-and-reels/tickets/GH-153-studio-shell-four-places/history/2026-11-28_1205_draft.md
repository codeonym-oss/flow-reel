# The studio's shell: four places and the running run

## Problem

The side bar lists the GH-109 screens (Workspaces, Scripts, Run, Reel). A person has to visit Workspaces to pick a
project, and sees a run going only on the Run screen.

## Change

- The side bar's final order: Home, Reels, Runs, and Settings at the bottom (disabled until GH-111).
- The top bar: a project switcher (the workspaces, "All projects", "Add a project" by path, with init), the running run
  as a pill (script, phase, step, time left, how many wait) that opens it, and the light and dark switch.
- The Workspaces screen goes; its adding and missing-folder messages move into the switcher (story decision 003).
- The side bar lists the places that exist: Scripts, Run and Reel stay until the tickets that replace them remove them,
  and each later ticket adds its own place.

## Done when

- Picking a project in the switcher filters every page; "All projects" shows them all; the choice survives a reload.
- A project can be added from its path, with init, from the switcher.
- A run started in a terminal appears in the pill within a second, on any page, and the pill goes when it ends.
- Light and dark, keyboard, phone to desktop widths.

## For the ticket pass

- Where the chosen project is kept: the URL, or the studio's data folder.
- How the pill learns of runs: a socket for all runs, or polling `/api/runs`.
