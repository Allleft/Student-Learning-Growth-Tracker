# M1-R1.1 root cause

Baseline: `b7f40082d0d80a873b49436b4c90d605759a6e93` on `feature/m1-core`.

## Independent reproduction

The new recovery unit test was run against the unchanged baseline store. Save Number=2, fail a write of Number=5, dispatch pagehide, await lock release, then dispatch pageshow with persisted=true. The observed state was exactly **Number=2, dirty=true, saveError=""**. The assertion expecting 5 failed. The original output is retained in `verification/before_reproduction.txt` in the new evidence package.

This first reproduction uses synthetic lifecycle events and a lock implementation that waits for its held callback to finish. It is not claimed as a real BFCache test.

## Failure path

`persist()` retained failed values in the shared in-memory snapshot and set a dirty flag. `pagehide` released the Web Lock. On cache restore, `startEditing()` acquired the lock and called `refreshRecords()`, which unconditionally replaced all records from LocalStorage and cleared the save error. Dirty did not identify the pending keys or their baseline values. Retry then wrote the reverted snapshot and cleared dirty.

Read-only storage events and blocked-read retry had the same snapshot-replacement risk. Merely skipping refresh while dirty would preserve the old whole snapshot and could overwrite another editor's newer, unrelated records. Rapid hide/show could also race outstanding lock acquisition and release callbacks.

## Actual browser investigation

The production build is tested by `scripts/verify-recovery-bfcache.mjs` using actual Chromium history navigation. It records trusted page transition events, per-document tokens, warnings, visible/persisted values, and browser version. CDP observes navigation directly, avoiding dependence on Playwright's normal Page navigation lifecycle during a cache restoration.

Chromium is tested both with Playwright's default BFCache-disable flag and with that one flag removed. The enabled run verifies actual persisted=true restores for both clean and pending states. The default run records persisted=false and a new document; it is a non-cache round trip, not BFCache success. See TEST_REPORT.md and raw JSON for measured results.

References: [Playwright navigation/BFCache limitations](https://playwright.dev/docs/navigations), [Chrome BFCache lifecycle guidance](https://web.dev/articles/bfcache). These explain the test setup; actual pass/fail results come from the saved browser observations.
