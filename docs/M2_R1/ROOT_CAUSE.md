# M2-R1 reproduction and root causes

Review baseline `89712f3aa5673cfe752b06f47b77216f4c6350c4` on `feature/m2-compare`. All examples use fictional local data. Paths under `verification/`, `screenshots/` and `probes/` refer to the separate M2-R1 evidence package.

## P0-01 • Clear applied to a different assessment

1. Give Jack Wilson a Number selection of 4 and a teacher note. Return to Emily Chen and open Clear entire assessment for Lesson 3, In Class.
2. Release the editing lock. In a second tab archive Emily and close that tab.
3. Return to the first page and use the pending confirmation. Navigation now selects Jack.

The baseline dialog retained the operation type. Its text and the eventual write used the current selection. A valid new Web Lock allowed an old decision about `student-1:5a-lesson-3:inClass` to clear `student-2:5a-lesson-3:inClass`. In the two-tab reproduction Jack's Number changed from 4 to null and “Keep Jack notes” became empty. The original action had no bound key, record comparison or ownership lifetime.

## P1-01 • An edit undid a newer archive

1. Open Emily's student form and type “Stale” into First name.
2. Release the lock. In the second tab change First name to “Latest” and archive that student.
3. Recover the first page and submit the old form.

The form retained old fields and supplied a null archive timestamp. Management matched identity and class, then applied the stale row. The persisted name changed from Latest Chen to Stale Chen and the archive timestamp became null. The same update mechanism accepted lesson fields and archive changes without a business-field comparison.

## Evidence

`verification/before.json` records both original failures with injected page transitions and real browser locks. `verification/bfcache_before.json` independently records both failures after real history traversal against a build of the original commit. In each cached failure the document identity survived and a trusted pageshow carried `persisted=true`. Compare `unchanged` against the second editor's saved snapshot. A false value means data changed. Early probe runs used a generic result label for successful observation, even when the observed action corrupted data. All attempts are retained.
