# M2 verification report

17 December 2026, Australia/Sydney. Windows, Node 24.13.1, npm 11.8.0 and Chromium 160.0.8195.19. The starting branch was created from origin/main at `0f495d07932b3560b4203a696c237e70ea67da1b`, including accepted M1 commit `a979e73b5b14c54cc67d4bbb8593b193fcb0e5d9`. Before editing, 52 Vitest and 28 Playwright tests passed.

## Final run

| Suite     | M1  | Added | Total | Passed | Failed | Skipped | Duration |
| --------- | --- | ----- | ----- | ------ | ------ | ------- | -------- |
| Unit      | 46  | 41    | 87    | 87     | 0      | 0       | 2.852 s  |
| Component | 6   | 0     | 6     | 6      | 0      | 0       | 0.207 s  |
| Browser   | 28  | 15    | 43    | 43     | 0      | 0       | 107.23 s |

The Vitest durations sum assertions by category. Combined Vitest wall time was 9.46 seconds. Playwright time is suite wall time with two workers. There were zero flaky cases. The 80 baseline cases are retained. Expectations now use V3 storage, explicit new clearing semantics, the expanded record shape, active-term lesson filtering, nullable selection and distinct student action controls.

Run `node scripts/verify-m2.mjs` on Windows with the Playwright Chromium browser installed. The command runs npm ci, typecheck, ESLint, Prettier check, Vitest, Playwright, production build, the history-navigation probe, both audits, npm ls, npm explain and an isolated Vite preview on port 8158. It writes logs and JSON to .local/m2/verification. The preview used the Vite entry point equivalent to the preview script with the port overridden. A real edit and reload passed. The Vite build showed no warnings. Browser checks found no application console errors or uncaught exceptions. The test runner emitted Node color-environment warnings.

## Scenarios checked

- V1 and V2 each migrated 60 fictional records to 60. Every key, level, null and completion state was compared. Tests covered duplicates, invalid JSON, future versions, failed backup, quota, failed readback, repeated initialization, legacy divergence, navigation recovery and a second tab without migration authority.
- The existing classroom exercise entered 180 levels and 60 distinct multilingual notes across 30 students and two phases. Persisted records and all 60 UI revisits were checked after reload.
- The integration case created a new student and lesson, recorded both phases and count 8, then verified changes of +2, 0 and −1. It changed the name, topic, term and date, reloaded, archived and restored both entities, and compared all records before and after. Exactly two records referenced the original IDs.
- The count tests cover boundaries 1, 3, 4, 10, 11, 20, 21, 50, 51, 100, 101, null, zero, negative, decimal, non-numeric and unsafe values. Browser tests exercised acceptance, cancellation and clearing in both directions.
- Tests covered actual text input, synthetic composition events, debouncing, context switching, immediate reload, clear/reset races, over-limit text, safe display, same-record text conflicts and retries. Real cached and non-cached navigation are separately recorded in bfcache_results.json.
- The seven editing and seven Compare viewport scenarios passed. See [visual review](M2_UI_REVIEW.md). Real mobile hardware, Safari, Firefox, OS-level IME interaction and teacher usability trials were not tested.

## Audit

Full npm audit exited 1 for four moderate development findings in editorconfig, glob, js-beautify and minimatch. Production audit exited 0 with no findings. The package manifest and lockfile remain unchanged. See the earlier [dependency path analysis](DEPENDENCY_AUDIT.md) and the new raw npm audit and explain outputs in the evidence archive. No force fix or major override was applied.
