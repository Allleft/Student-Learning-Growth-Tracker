# M1-R1.1 test report

17 December 2026 · Australia/Sydney. Baseline b7f40082d0d80a873b49436b4c90d605759a6e93. All results below are actual execution; logs and JSON are in the separate M1-R1.1 evidence package.

## Full regression

| Category  | Previous | Added | Passed | Failed | Skipped | Seconds |
| --------- | -------- | ----- | ------ | ------ | ------- | ------- |
| Unit      | 33       | 13    | 46     | 0      | 0       | 1.660   |
| Component | 6        | 0     | 6      | 0      | 0       | 0.216   |
| Browser   | 25       | 3     | 28     | 0      | 0       | 52.79   |

Unit/component durations sum individual test durations; Browser is suite wall time. All previous 33 unit, 6 component and 25 browser cases are retained without modification. The existing 30-student, 60-distinct-assessment, 180-selection UI test passed, including persistence and UI restoration. All browser tests reported no console errors or uncaught exceptions.

| Command                                                                                                      | Exit | Seconds |
| ------------------------------------------------------------------------------------------------------------ | ---- | ------- |
| `npm run typecheck`                                                                                          | 0    | 3.84    |
| `npm run lint`                                                                                               | 0    | 5.82    |
| `npm run format:check`                                                                                       | 0    | 1.79    |
| `npm run test -- --reporter=default --reporter=json --outputFile=.local/r1-1/verification/unit_results.json` | 0    | 7.39    |
| `npm run test:e2e -- --workers=2 --reporter=line,json`                                                       | 0    | 54.13   |
| `npm run build`                                                                                              | 0    | 7.30    |
| `node scripts/verify-recovery-bfcache.mjs`                                                                   | 0    | 7.19    |

No dependency installation or upgrades were required for this targeted fix. The previous development audit findings are unchanged; this is not a new clean-audit claim.

## Requested recovery cases

| Case                        | Verification                                                                                  | Result                    |
| --------------------------- | --------------------------------------------------------------------------------------------- | ------------------------- |
| 01 Pending recovery         | Number 2→5; failed write; lock release/restore; error and dirty retained; retry and reload    | PASS                      |
| 02 Different records        | Pending Emily plus another tab's committed Jack; both survive merge and retry                 | PASS                      |
| 03 Same record              | Local 5 and stored 4 remain intact; conflict blocks writes and repeated retry                 | PASS                      |
| 04 Storage event            | Pending edits survive assessment-key and clear-all events; real cross-tab event checked       | PASS                      |
| 05 Repeated failure         | Three failure/restore/retry cycles; no false Saved state                                      | PASS                      |
| 06 Clean recovery           | Latest persisted record loaded after reacquisition                                            | PASS                      |
| 07 Rapid lifecycle          | Queued and held locks invalidated/released; UI permission matches real held state             | PASS                      |
| 08 Multiple pending records | Different students/lessons/phases plus null clearing retained and saved                       | PASS                      |
| 09 Reset                    | UI Cancel retains pending; failed Reset retains pending; confirmed successful Reset clears it | PASS                      |
| 10 Actual BFCache           | Trusted persisted=true and same document token observed in production Chromium                | PASS for this environment |

Additional unit checks cover unreadable/corrupt storage recovery, creation of a previously absent pending key, identical desired values committed externally, and a lock callback arriving after pagehide without return. Added tests: 13 unit and 3 browser. The four navigation experiments below run separately from the 28 Playwright suite cases.

## Real browser history navigation

Browser: Chromium 160.0.8195.19, full bundled browser in headless mode. Production build served on an ephemeral localhost port. The enabled mode removes only Playwright's default --disable-back-forward-cache flag. No synthetic pageshow events are used in these four experiments.

| Mode             | State   | pageshow.persisted | isTrusted | Document | Restored Number | Result                                            |
| ---------------- | ------- | ------------------ | --------- | -------- | --------------- | ------------------------------------------------- |
| default-disabled | Clean   | false              | true      | New      | 2               | Non-cache PASS; BFCache NOT VERIFIED for this run |
| default-disabled | Pending | false              | true      | New      | 2               | Non-cache PASS; BFCache NOT VERIFIED for this run |
| enabled          | Clean   | true               | true      | Same     | 2               | BFCache PASS                                      |
| enabled          | Pending | true               | true      | Same     | 5               | BFCache PASS                                      |

In the enabled pending case, Number=5 and Not saved remained after real history restoration; Retry saved 5, and a subsequent real reload restored 5. The clean cached case restored 2. In the default-disabled pending case, the browser displayed a beforeunload warning, the test accepted leaving, and a new document loaded the last saved 2. That is expected loss of memory-only failed writes after explicit departure, not BFCache recovery success. The original document's event history and tokens are included in bfcache_results.json.

## Visual verification

Actual pending-recovered and same-record-conflict screenshots were inspected. Both retain Number level 5 and Not saved. The conflict message is visible and controls are disabled, while saved remote Number=4 is preserved in the recorded storage check. The application layout and rubric were not redesigned. Four additional production-navigation screenshots accompany the raw transitions.

## Limitations

Same-record conflicts are deliberately blocked; there is no automatic merge or per-record resolution UI. Retry rechecks against the original baseline; a confirmed Reset discards all demo records. Failed writes remain memory-only, so a non-cached unload/forced crash can lose pending edits despite the unload warning. BFCache eligibility is browser/environment dependent. Physical devices, Safari/Firefox and all browser-specific caching policies are NOT VERIFIED by these Chromium results.

## Reproduce and delivery

Run npm ci and npx playwright install chromium in a clean checkout, then node scripts/verify-recovery.mjs on Windows. It executes all required checks, creates raw results and runs the real-history probe against the new production build. Source and results are packaged by scripts/package-recovery-evidence.py after commit/push; the ZIP is reopened, extracted and compared against MANIFEST and Git blobs. Final commit/remote identifiers are external delivery metadata, avoiding self-referential hashes in the committed report. Original M1-R1 evidence is preserved and its SHA256 checked before and after packaging.
