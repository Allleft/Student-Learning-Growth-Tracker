# M2-R1 verification • 17 December 2026

## Automated regression

| Layer                      | Retained | Added | Passed |
| -------------------------- | -------: | ----: | -----: |
| Business logic and storage |       87 |    20 |    107 |
| Vue components             |        6 |     6 |     12 |
| Playwright Chromium        |       43 |    16 |     59 |
| Total                      |      136 |    42 |    178 |

Type checking, lint, formatting, Vitest, Playwright with two workers and production build passed. No failed or skipped cases and no flaky browser cases. JSON reporters and command logs are under `verification/` in the evidence package. Additional history probes are counted separately.

## Requested cases

New regression code is in `tests/unit/recovery.test.ts`, `tests/components/StaleActions.test.ts` and `tests/e2e/recovery.spec.ts`. Existing M2 integration and storage checks continue to exercise valid user actions.

| Cases | Operation and assertion                                                                                                                                                                           |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 01–02 | Archive Emily or the active lesson while a clear is open. Attempt the old callback. The complete saved V3 data remains identical, including Jack's notes.                                         |
| 03–04 | Change the same assessment or create a student and lesson before returning to a pending clear or Reset. The newer data survives. A separate unit test mutates storage without releasing the lock. |
| 05–08 | Archive or rename a student, archive a lesson or edit its topic, date and term. The previous form cannot overwrite or restore it. The input stays visible.                                        |
| 09–11 | Reject stale archive and restore requests. Accept normal edit, archive and restore. Preserve unrelated changes in the same session.                                                               |
| 12    | Invalidate count application, changing the range and clearing both values. Reject delayed confirmation after a newer write.                                                                       |
| 13    | Fail a draft write for a newly created student and lesson, then Reset elsewhere. Verify no invalid reference, an identifiable draft, unrelated saves and explicit discard.                        |
| 14–15 | Clear the Stack levels and count while retaining text. Clear an entire assessment and verify isolation of the opposite phase and other keys.                                                      |

The V1 and V2 migrations each retained 60 records. The class exercise covered 30 students, 60 distinct keys and 180 Stack selections. Multilingual notes, read-only Compare, archive and restore, retry after storage failure and same-record conflict protection remain covered.

## History navigation

The routine recovery tests inject page transitions in Playwright tabs with Web Locks. The separate `probes/history.mjs` uses Chromium history navigation and a production build. It checks trusted pageshow events, persisted state and document identity. A second tab renames and archives Emily while the first page is away. After returning, the probe attempts the remaining action and compares the full V3 string to the second tab's final save.

- Original build, Chromium 160.0.8195.19 — two disabled-cache controls and four evicted edit attempts reported `persisted=false`. Both actual hits, one clear and one edit, reported `persisted=true` and changed the saved data. All eight observations are in `bfcache_before.json`.
- Fixed build — both disabled-cache controls reported `persisted=false`. With caching enabled, clear and edit each produced a trusted `persisted=true` return in the same document. The clear dialog expired. The disabled form retained “Stale”. All four runs kept the exact persisted snapshot. See `bfcache_after.json` and `stale_history.txt`.
- The existing pending-level and pending-text history checks are recorded separately in `bfcache_results.json`. Ordinary reloads do not count as cache hits.

The probes use synthetic students on Windows. Cache eligibility depends on the browser and focus state. The original edit probe achieved a hit after focus moved to Save changes. Safari, Firefox, hardware devices and native IME behavior were outside this run.
