# Stacker M3 delivery

M3 is ready for independent review on `feature/m3-quick-entry` against `main`. The submitted scope is the Lessons workspace, roster overview, sequential keyboard and pointer entry, attendance, Schema V4 and the associated safety checks.

- [Implementation](M3_IMPLEMENTATION.md) and [data model](M3_DATA_MODEL.md)
- [Migration](M3_MIGRATION.md) and [integrity review](M3_DATA_INTEGRITY_REVIEW.md)
- [Quick Entry](M3_QUICK_ENTRY.md) and [attendance](M3_ATTENDANCE.md)
- [Tests](M3_TEST_REPORT.md), [performance](M3_PERFORMANCE.md) and [visual review](M3_UI_REVIEW.md)

All 224 automated tests passed. Inspect the separate evidence package for the source snapshot, precise Git identities, reproducible inputs, complete logs, screenshots and checksums. The original reference sheet and runtime artifacts are excluded from the public repository.

## Review path

Run `npm ci` and `npm run dev`. Open 127.0.0.1 on port 8157 in a separate profile. Check Emily in Students and then Lessons. Choose an empty lesson, start Quick Entry, enter 2, 3, 2 and press Enter. Revisit the previous student. Check the Incomplete filter, mark an absence, switch to After Class and record makeup work. Reopen the student and compare both phases.

## Readiness

Before approving any next milestone, evaluate keyboard speed with teachers, verify Safari and an actual iPad, test native IME and review storage headroom with realistic note lengths. The 8,000-record fixture exceeded the normal Stack latency target. No M4 features were started. No merge or public deployment is part of this delivery.
