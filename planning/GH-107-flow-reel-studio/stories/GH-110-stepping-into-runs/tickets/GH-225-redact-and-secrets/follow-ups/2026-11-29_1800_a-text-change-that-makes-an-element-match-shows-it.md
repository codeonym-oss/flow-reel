---
status: done
from: person
found-while: GH-110
resolved-by: fix/225-redact-text-changes (decision 004)
---

# An element whose text changes so that a redacted locator matches it shows until it is covered

`redact` (src/adapters/playwright/redact.ts) marks what a locator matches whenever the page changes, through a
mutation observer and a round trip to the script's process. Elements the page *adds* are kept hidden until that
round trip is done (GH-225 decision 001), so they never show. An element that is already there and only *changes*
(its text or an attribute) so that the locator matches it now, such as `getByText(/IBAN/)` on a cell whose text is
filled in later, is not hidden: it shows for the round trip, about a frame or two.

Left for later because the docs give a way around it (redact a container that is already there), and hiding on
every text change would delay every update the app paints.

A fix: in `watchDocument`, also hide the element whose text or attributes changed (the mutation's target, or its
parent for a text node) until the next marking is done, as is done for added elements; then check the effect on an
app that updates often (a clock, a progress bar) and extend the redact e2e test in test/e2e/runs.test.ts with an
element whose text is filled in after a click.
