# 004: while a cover matches by text, an element whose text or name changes is hidden until marked

**Date:** 2026-11-29 (the person chose it, from three options)

**Decision:** **When a cover's locator can come to match an element by its text or name (`getByText`, `getByRole`
with a name, `getByLabel`, `hasText`, and any locator it can't read), an element whose text, or whose name attribute
(`aria-label`, `aria-labelledby`, `title`, `alt`, `placeholder`, `role`), changes is hidden until the marking after the
change is done, as an added element is (decision 001). With only test id, role-without-name and CSS covers, nothing
that changes is hidden.**

**Why:** an element already on the page whose text changes so that it matches showed until it was covered: an IBAN
filled into a cell after a click. Hiding every change would make anything that updates often (a clock, a progress bar)
flicker in every script with a cover; only text locators can come to match that way, so only they pay for it.

**Considered:** hiding every change (flicker for every script with a cover); leaving it to the docs (the leak stays).

The locator is read from `locator.toString()`. A description that isn't one of the forms read as unchanging,
including one the script set with `describe()`, counts as matching by text: a wrong reading costs a flicker, never a
leak.
