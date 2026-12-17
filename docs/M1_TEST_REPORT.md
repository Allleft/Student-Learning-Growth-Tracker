# M1-R1 test report

17 December 2026 · Australia/Sydney. Real Windows/Chromium execution, not physical iPad testing.

## Results

| Category  | Previous | Current | Passed | Failed | Skipped | Seconds |
| --------- | -------- | ------- | ------ | ------ | ------- | ------- |
| Unit      | 19       | 33      | 33     | 0      | 0       | 0.170   |
| Component | 4        | 6       | 6      | 0      | 0       | 0.140   |
| Browser   | 15       | 25      | 25     | 0      | 0       | 46.90   |

Unit/component seconds are sums of individual assertions; browser seconds are suite wall time. Original 23 unit/component and 15 browser tests are retained. Added 14 unit, 2 component and 10 browser cases. Color assertions were updated to retain checks of all five original base colors while separately verifying selected/empty/unselected treatments.

## Clean-install commands

| Command                                                                                                    | Result                                    | Seconds |
| ---------------------------------------------------------------------------------------------------------- | ----------------------------------------- | ------- |
| `npm ci`                                                                                                   | PASS                                      | 16.32   |
| `npm run typecheck`                                                                                        | PASS                                      | 3.73    |
| `npm run lint`                                                                                             | PASS                                      | 4.25    |
| `npm run format:check`                                                                                     | PASS                                      | 1.63    |
| `npm run test -- --reporter=default --reporter=json --outputFile=.local/r1/verification/unit_results.json` | PASS                                      | 5.52    |
| `npm run test:e2e -- --workers=2 --reporter=line,json`                                                     | PASS                                      | 48.13   |
| `npm run build`                                                                                            | PASS                                      | 6.60    |
| `npm audit --json`                                                                                         | 4 moderate development findings; reviewed | 2.39    |
| `npm audit --omit=dev --json`                                                                              | PASS                                      | 1.62    |
| `npm ls --depth=0`                                                                                         | PASS                                      | 1.49    |
| `npm explain glob minimatch editorconfig js-beautify`                                                      | PASS                                      | 1.59    |

Production preview also passed a real Chromium edit/reload check on port 8158. All browser tests assert no console errors or uncaught exceptions. The audit exit code is intentionally recorded and is not suppressed as a clean audit.

## Measured viewports

| Viewport  | Tier height | Stack top Y             | Bottom tier Y           | Heading bottom Y         | All tiers / titles | Overflow | Scroll for core | Result |
| --------- | ----------- | ----------------------- | ----------------------- | ------------------------ | ------------------ | -------- | --------------- | ------ |
| 1920×1080 | 68px        | 557.5 / 557.5 / 557.5   | 929.5 / 929.5 / 929.5   | 977.5 / 977.5 / 977.5    | Yes / Yes          | No       | No              | PASS   |
| 1440×900  | 52px        | 520.5 / 520.5 / 520.5   | 812.5 / 812.5 / 812.5   | 860.5 / 860.5 / 860.5    | Yes / Yes          | No       | No              | PASS   |
| 1366×768  | 48px        | 417.6 / 417.6 / 417.6   | 681.6 / 681.6 / 681.6   | 723.6 / 723.6 / 723.6    | Yes / Yes          | No       | No              | PASS   |
| 1280×800  | 48px        | 417.6 / 417.6 / 417.6   | 681.6 / 681.6 / 681.6   | 723.6 / 723.6 / 723.6    | Yes / Yes          | No       | No              | PASS   |
| 1180×820  | 48px        | 417.6 / 417.6 / 417.6   | 681.6 / 681.6 / 681.6   | 723.6 / 723.6 / 723.6    | Yes / Yes          | No       | No              | PASS   |
| 1024×768  | 48px        | 417.6 / 417.6 / 417.6   | 681.6 / 681.6 / 681.6   | 723.6 / 723.6 / 723.6    | Yes / Yes          | No       | No              | PASS   |
| 390×844   | 60px        | 660.6 / 1110.1 / 1559.6 | 992.6 / 1442.1 / 1891.6 | 1042.1 / 1491.6 / 1941.1 | No / No            | No       | Yes             | PASS   |

All viewport tests found no text clipping or icon overlap. Desktop/tablet tier rows align; mobile stacks are vertical and intentionally need scrolling. Desktop initial-screen measurements exclude error/read-only banners; those may require extra scrolling so that warnings remain visible. Footer/help text may require scrolling at short heights.

## Integrity coverage

30 students × 2 phases × 3 dimensions = 180 real UI selections. The test encodes record index 0–59 as three base-5 digits plus one, yielding 60 distinct, reproducible level triplets. All 60 unique keys are compared against LocalStorage after refresh, then all 60 records are revisited through the UI. No omissions, duplicates or cross-record contamination were found.

Same-name students are tested with separate IDs. A fixture expands the real app to 20 lessons without changing production demo data. Additional tests cover immediate active-lesson changes, hover, keyboard, rapid edits/reload, null clearing, write failure followed by navigation/retry, invalid JSON, unsupported versions, invalid levels/IDs, duplicate JSON keys, read-denied storage, repeated initialization and unrelated-storage preservation.

Cross-tab A/B/C and renderer-crash recovery are tested in the same browser context/origin. Read-only tabs cannot write; editor handoff reloads current records. Navigation remains tab-local. See [data integrity review](DATA_INTEGRITY_REVIEW.md).

## Environment and limitations

Node 24.13.1, npm 11.8.0; Vue 3.5.47, Pinia 4.1.1, Vite 8.4.4, TypeScript 6.0.3, Tailwind 4.3.5, Lucide Vue 1.93.0, Vitest 5.1.2, Vue Test Utils 2.4.11, Playwright 1.66.0 (Chromium 160.0.8195.19), ESLint 10.17.0, Prettier 3.10.3. Lockfile and dependency_versions.txt contain exact resolution.

NOT VERIFIED: physical iPad, Safari/Firefox, assistive technology, teacher usability trial. Browser memory cannot guarantee recovery after a crash while LocalStorage refuses writes; explicit errors and an unload warning protect against unannounced loss. No public deployment or M2 functionality.

## Evidence

The external package includes raw command logs/JSON, seven viewport measurements, 60-record expected/actual data, four multi-tab result files, baseline source manifest and tests, six before screenshots, and twenty after screenshots including production preview. Source is extracted from the final Git commit and verified by SHA256 after ZIP extraction. Git SHA and PR metadata are recorded after commit in the package's git/ directory to avoid a self-referential SHA in source documents.
