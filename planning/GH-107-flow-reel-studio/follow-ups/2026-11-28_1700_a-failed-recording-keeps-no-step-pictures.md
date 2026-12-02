---
status: done
from: agent
found-while: GH-158
resolved-by: GH-170
---

# A recording that fails keeps no pictures of its steps

A run's page shows the step a failed run stopped at with its picture (GH-158), from `/api/step-picture`, which reads
`<run>/record/steps/`. A recording that fails never becomes a result: `record.tmp` is left empty (seen in the runs of the
Saved views kit, 2026-11-28), so a failure during recording, the most common one, shows its step without a picture.

Left for later because it changes what the composer keeps from a failed phase, not the studio. Fixing it would take the
record phase keeping the steps' pictures taken so far (or one picture of the page as it failed) somewhere a failed run
keeps, and `stepPicture` reading them there; the checks story (story 2 of the redesign) may want the same picture.
