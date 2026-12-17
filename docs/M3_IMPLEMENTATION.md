# M3 implementation

Students remains the default. The header switches to Lessons without changing the active class, term, lesson or editable phase. Compare leaves the last editable phase available. Selecting a student name opens the individual assessment. Lessons returns to the same search, filter and roster scroll position while the context remains valid.

## Shared data

- `src/domain/overview.ts` derives rows, primary status, eligibility, search results and counts. The roster badges use the existing level text and palette.
- `src/stores/workspace.ts` holds tab-local navigation, the ID queue and progress. `src/stores/tracker.ts` owns all business changes and editing rights.
- `ClassOverview.vue` exposes the active lessons, lesson management, compact totals, phase selector and roster. Name opens the assessment, pencil starts here and the attendance button opens a confirmation.
- `QuickEntry.vue` uses AssessmentStack and DetailsPanel. All views share the same keys. No duplicate assessment database, new phase, backend or analytics is involved.

Search includes normalized display names, first and last names, and IDs. Duplicate display names show IDs. An empty class offers student creation. An empty term offers lesson creation. The filter never changes whole-class totals.

See [Quick Entry](M3_QUICK_ENTRY.md), [attendance](M3_ATTENDANCE.md), [migration](M3_MIGRATION.md) and [verification](M3_TEST_REPORT.md).
