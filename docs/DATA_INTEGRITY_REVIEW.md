# Data integrity review

Historical M1-R1 review below. Independent follow-up found a pending-data lifecycle gap; M1-R1.1 fixes it and supersedes the recovery claims here. See [root cause](M1_R1_1/ROOT_CAUSE.md), [fix](M1_R1_1/FIX_SUMMARY.md) and [new verification](M1_R1_1/TEST_REPORT.md).

**PASS** for the tested M1-R1 scenarios.

30 students × 2 phases × 3 dimensions = 180 real UI selections. The test encodes record index 0–59 as three base-5 digits plus one, yielding 60 distinct, reproducible level triplets. All 60 unique keys are compared against LocalStorage after refresh, then all 60 records are revisited through the UI. No omissions, duplicates or cross-record contamination were found.

Same-name students are tested with separate IDs. A fixture expands the real app to 20 lessons without changing production demo data. Additional tests cover immediate active-lesson changes, hover, keyboard, rapid edits/reload, null clearing, write failure followed by navigation/retry, invalid JSON, unsupported versions, invalid levels/IDs, duplicate JSON keys, read-denied storage, repeated initialization and unrelated-storage preservation.

Cross-tab A/B/C and renderer-crash recovery are tested in the same browser context/origin. Read-only tabs cannot write; editor handoff reloads current records. Navigation remains tab-local. See [data integrity review](DATA_INTEGRITY_REVIEW.md).

## Concurrency mechanism

A held exclusive Web Lock is the write authority. Read-only tabs never save assessments or reset shared data. They can navigate locally and observe storage updates. After the editor closes, Enable editing acquires the lock, reloads shared records and only then enables editing. Tests confirm rejected stale/simultaneous writes, explicit handoff, refresh and an actual Page.crash renderer exit. Storage events alone are not relied on for exclusion.

Schema-v2 persistence contains only records; SessionStorage navigation is per tab. Valid v1 data is preserved/migrated. Invalid JSON, duplicate keys, unsupported versions, unknown or cross-class identifiers and out-of-range levels are blocked. Reset touches only application data; unrelated storage is preserved.

Write failure retains edits under their original keys while the user navigates. Retry persists all retained edits. A visible error and beforeunload warning distinguish unsaved data from saved data. A forced crash or ignored unload prompt can still lose memory-only failed writes; the report does not claim otherwise.
