# M3-R1 verification

Review baseline `cce3ab5150820fe1fbed59ee5044260a550b90ad`. The tests use fictional records and isolated Playwright Chromium profiles. The original M3 ZIP remains a separate artifact.

## Automated regression

| Layer      | Original M3 | New | Passed |
| ---------- | ----------: | --: | -----: |
| Unit       |         134 |   0 |    134 |
| Component  |          15 |   8 |     23 |
| Playwright |          75 |  21 |     96 |
| Total      |         224 |  29 |    253 |

The final run passed type checking, lint, formatting, Vitest (12.22 seconds), Playwright with two workers (167.94 seconds), the production build and both history probes. There were zero failures, zero skipped tests and zero flaky browser tests. The source hash set covers 58 files.

## Browser cases

The sequence in `tests/e2e/m3-r1.spec.ts` covers all 15 requested groups. Case 14 runs separately for each navigation action. Three additional tests cover editing an actual count from Additional details, leaving with unsaved input and a same-key external mutation without lock turnover.

| Cases | Checks                                                                                                                                                                                                                                                         |
| ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 01–02 | Confirm saves 2 / 2 / 5 with a null count. Reload, overview, Students and Compare agree. Cancel keeps 2 / 3 / 2 and 12. Entering 3 then 4 saves 2 / 3 / 4 with 12.                                                                                             |
| 03–04 | Tab selects the confirmation button. Enter accepts without changing student. Escape cancels only the modal.                                                                                                                                                    |
| 05–08 | An immediately following digit fills empty Complexity or replaces an existing value. Pointer and keyboard input share the same state. Rapid digits during the dialog leave storage untouched.                                                                  |
| 09–10 | A forced V4 write failure holds 2 / 2 / 2 in the draft while storage keeps 2 / 3 / 2 and 12. Failed Retry stays at Number. Successful Retry reaches Complexity once and clears the earlier movement warning. Lock recovery rejects the original dialog button. |
| 11–13 | Ten distinct counts alternate between incompatible and matching levels. All ten keys are checked after reload. Reopening a batch resets the input position. Clearing both values keeps Number ready for a replacement.                                         |
| 14–15 | Skip, Previous, Next incomplete and Save & Next each move once on a double-click. Attendance retry saves the marker and preserves both students' assessments until the next deliberate edit.                                                                   |

The component tests in `tests/components/QuickEntry.test.ts` exercise changes of student, lesson, phase and batch, a changed baseline, cancelled and replayed IDs, and repeated retries in the same or a new session.

## Evidence

- `verification/before_reproduction.json` and `verification/after_verification.json` show the same physical inputs, selected student, active dimension and persisted record. The probe is included under `probes/`.
- `verification/multiple_students_results.json` includes the student ID, key, initial count, expected fields and actual record for each student. The original counts were 1, 3, 4, 8, 11, 17, 21, 42, 51 and 80. Five incompatible counts cleared. The five compatible counts stayed intact.
- `verification/stale_confirmation_results.json` records injected page transitions with real Web Locks. `verification/quick_history.json` separately records actual Chromium history navigation. With caching enabled, the Save & Next, attendance and Number probes each returned to the same document with trusted `pageshow.persisted=true`. The old Number dialog expired. The paused editor stayed on Emily and Number, with level 3 and count 12. All three cached returns and the three ordinary reload controls preserved the other tab’s full saved snapshot.
- The retained M3 flow checks 30 students, two phases, 60 unique keys and 180 selections. The mixed attendance exercise retains 22/28 in class and 25/30 after class. V1, V2 and V3 migration, existing recovery and same-record conflict tests remain in the full suite.

The screenshots include an intermediate Retry warning that was discovered during review. The final Retry screenshot and automated assertion verify that the obsolete warning disappears after the confirmed save.
