# M2-R1 changes

## Decisions remain attached to their original target

The tracker owns pending confirmations. The dialog receives display text and a unique one-use ID. The tracker retains the operation, key, phase, class, term, student, lesson, record values and edit session captured at opening. Confirming checks the ID, live lock, page state, selection, active owners, local values and a fresh storage read. With a pending edit it checks the original persisted baseline separately. A mismatch expires the request and asks the teacher to review the current record. A late callback cannot consume a newer dialog.

Page hide releases the Web Lock and invalidates the session. A successful acquisition starts another session. Navigation and successful management expire confirmations. Both clear operations and all three Number conflict decisions share this path. Reset checks the raw V3, legacy and backup values plus pending edits before calling the existing reset logic. A changed snapshot requires a fresh decision. A failed reset keeps the pending edits.

## Catalog changes

`src/domain/actions.ts` defines create, edit, archive and restore as distinct operations. `ManagerDialog.vue` captures the session and copies the original business fields when opened, including rows offered for restoration. `tracker.ts` reads the latest validated snapshot on submission. Only the requested fields of the matching current row can change. The lesson-number uniqueness check still includes archived lessons. Teachers can copy text from an expired form and reopen the latest record.

## Recovery

An unsaved assessment keeps its original key, business baseline and readable owner label. If either owner is unavailable, the tracker separates that draft from writes. The teacher can copy the draft, restore an archived owner and retry, or explicitly confirm discarding just that unavailable draft. The normal assessment editor continues saving eligible records.

The header indicates an unapplied count. Escape cancels it. Cancelling a Reset preserves the input. Successful Reset, confirmed clear and cancellation of a Number conflict refresh the displayed count from the assessment.

The rubric, assessment keys, V3 schema, migration code and dependencies are unchanged.
