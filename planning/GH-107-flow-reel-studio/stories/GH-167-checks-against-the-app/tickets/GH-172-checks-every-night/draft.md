# Checks every night

## Problem

A check only helps if it runs before someone shares an outdated reel.

## Change

- `flow-reel.json` gets `checks`: `every` night, week or never, `at` a time; `never` by default, 02:00 when on (story decision 007;
  decision 005).
- The studio's server checks each workspace's scripts at that time while it runs, one at a time. A script whose app
  doesn't answer is skipped. A missed time is not caught up.
- Home says what the last scheduled check found: "14 of 15 still work, invite-team doesn't", or that it was skipped.

## Left for the ticket pass

- How "the app answers" is asked (the script's `url`, from the host).

## Done when

- With `"at"` a minute ahead, the studio checks every script then, and Home says how many still work.
- With the app stopped, the scripts are skipped and Home says so.
