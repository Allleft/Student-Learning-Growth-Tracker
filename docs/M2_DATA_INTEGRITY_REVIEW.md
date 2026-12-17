# M2 data integrity review

## Findings

Each assessment remains identified by student, lesson and phase. Dynamic catalog validation enforces class membership and stable identities. Archiving removes items from the active list and preserves their data. Lesson numbers remain reserved after archiving. Progress excludes archived lessons and other terms. Management reads the latest validated data and writes a candidate before publishing the catalog change to the UI. Pending writes must succeed before management can commit.

The M1-R1.1 Web Lock and lifecycle epoch protections remain in use. A pending entry contains the original baseline and latest desired record. All three levels, exact count and five text fields participate in equality. Timestamps are ignored. Restore and retry overlay only pending keys on the latest validated records. If another editor changed the same record to a different value, writing is blocked and both versions remain available in memory and storage respectively. Retry checks again without selecting a winner.

## Text lifecycle

Input stages the value under the original composite key immediately. The field is applied to that record before the 400 ms timer is scheduled. The callback flushes the ledger without consulting the then-selected student. Blur, navigation, opening management, unload and pagehide flush ready edits. Composition suppresses saves until completion. An interrupted composition is retained as pending with an unsaved warning. Clear and reset invalidate delayed work. Reset clears pending edits after its replacement write succeeds.

Reflection and sentence fields allow 2,000 UTF-16 code units, teacher notes 4,000. Over-limit input remains visible with a counter and cannot be persisted until corrected. One invalid pending field can block other pending writes. Actual count is an explicit draft until Enter or Apply count. A draft that has not been applied is not part of the assessment and can be abandoned by switching context.

## Observed results

The 30-student exercise verified 60 unique records with text. The two-tab text test retained “Local text only” in the pending tab and “Other editor” in storage. A separate failed text write succeeded on Retry. Storage events, rapid lock release/reacquisition, failed reads, repeated failure, multiple pending records, differing-record merges and reset cancellation passed the retained M1-R1.1 regressions.

The production probe ran four actual Chromium round trips. With the default BFCache-disable flag removed, both clean and pending cases had trusted persisted=true events and matching document tokens. Pending Number 5 and multilingual teacher text survived, displayed Not saved, and persisted through Retry and reload. Default-disabled runs rebuilt the document with persisted=false. Accepting the beforeunload warning abandoned memory-only failed edits and reloaded the last saved values. The probe did not count these reloads as BFCache success.

Pending data is memory-only when storage refuses writes. There is no server backup or automatic same-record merge. The original raw migration backup predates later V3 edits. Old app versions use an independent key and cannot merge later edits into V3. See [migration and recovery](M2_MIGRATION.md).
