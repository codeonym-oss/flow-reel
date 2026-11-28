# A reel is current, or its app changed

## Problem

The studio can say a script changed since its reel, but not that the app did: a reel with an unchanged script can show
screens that are gone (GH-152 decision 004).

## Change

- A reel's state, worked out from its manifest and its script's runs (story decision 002): current, script changed,
  app changed, not checked, last run failed. The reels list says when each was last checked.
- Reels: "Check all now"; a reel's page: "Check it against the app now" with how long it takes and the last check.
- Home's "Needs you" gains "app changed", with See why.

## Done when

- A reel made today shows current; after a failed check with its script unchanged, app changed.
- After 7 days without a check it shows not checked.
- Check all now starts one check per script, and they take turns.
