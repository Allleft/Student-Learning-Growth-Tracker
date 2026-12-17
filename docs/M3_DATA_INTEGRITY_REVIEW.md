# M3 integrity review

## Ownership

The same exclusive editor lock covers all V4 changes. A confirmation captures the target and lock generation. Page hide expires it. A restored Quick Entry page pauses for review before accepting edits. Movement checks the original key, phase, course, term, class, owner, session, stored assessment and attendance. An invalid current owner or changed lesson stops the session. Pending assessments keep their initial keys and baselines. Detached drafts stay separate from eligible writes.

## Writes and failures

Stack selection reuses the existing full assessment update. Text stages immediately and flushes after inactivity or blur. An unapplied count, an open conflict, composition or a failed current write prevents movement. The header and row identify pending changes. The saved payload is read back before a successful return. Retry never advances by itself. Reset checks the pending ledgers and storage keys.

Attendance captures both phase records, original marker, student and lesson. A confirmed change checks them against storage and writes the latest document with the single marker changed. A failed marker write keeps the original intent available for Retry. If the saved marker, work or owning entity changed, the stale write is rejected. A confirmed discard keeps the latest saved data. Existing history is retained even when absent.

## Residual limits

This is one-origin, single-editor coordination. Direct nonparticipating storage writers cannot be given a transactional guarantee. Same-key assessment conflicts require manual review. Closing or reloading can lose unsaved memory-only drafts. Committed values and valid tab navigation can be restored. Unsupported Web Locks leave editing disabled.

The browser tests simulate storage failures and lifecycle events in isolated contexts. Dedicated production history probes record actual browser events separately. See [test report](M3_TEST_REPORT.md).
