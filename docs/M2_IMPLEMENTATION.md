# M2 implementation

The existing Vue workspace keeps its green header, roster, lesson cards, original rubric and compact editing layouts. The assessment panel switches between two editable phases and a read-only comparison. A view change can flush pending input but never creates a third assessment.

## Working with records

- ComparePanel computes each change from the two ordinal levels. Missing sides remain visible with “Not recorded” and an em dash. Green and amber arrows describe direction. No sum, percentage or formal grade is calculated.
- AssessmentStack is shared. In Compare it has unique heading IDs, disabled buttons, no keyboard handler, no Clear control and no editable hover treatment. Edit actions return to the same student and lesson.
- DetailsPanel captures the original assessment key at mount. Reflections use the phase-specific fields. Examples and teacher notes are separate. All text is escaped and multiline display preserves breaks.
- The exact count commits with Enter or Apply count. A count outside an existing range requires confirmation. A conflicting manual level change requires clearing the count. Removing a count alone retains its range. Clearing Number with a count requires confirmation.
- Clear stack selections retains text. Clear entire assessment removes text as well. Both clear the exact count for just the current phase. Reset explicitly restores the entire fictional demo.

## Management

ManagerDialog uses native modal dialogs for creating, editing, archiving and restoring. Students use separate first, last and optional display names. A matching display name requires confirmation. IDs identify namesakes. Existing class links cannot be edited. New students start with no records. New lessons select In Class and are shared by all students in the chosen class.

The term selector filters active lessons and progress. Numbers default to the highest number plus one, including archived lessons. The catalog rejects duplicates within a class and term. Editing a lesson retains its ID and follows it into its new term. Archive is reversible and keeps every assessment. Empty classes and terms offer an add action. There is no permanent delete.

## Code map

- src/domain/assessment.ts holds the rubric, limits, count mapping, comparison and pending-record equality.
- src/domain/catalog.ts defines dynamic entities, validates references and repairs navigation.
- src/repositories/localStorage.ts validates, migrates and saves V3.
- src/stores/tracker.ts coordinates editing permissions, catalog transactions, pending assessments and tab navigation.
- src/styles/m2.css scopes new layout rules to the M2 controls.
- tests/unit/m2.test.ts and tests/e2e/m2.spec.ts exercise the added workflows. scripts/verify-m2.mjs collects real run artifacts.

The browser stores a full local snapshot. This demo is intended for fictional data. Any future batch workflow needs its own explicit save-failure policy, input-context handling and performance measurements. M3 work has not started.
