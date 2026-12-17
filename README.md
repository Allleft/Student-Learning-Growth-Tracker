# Stacker · Student Learning Growth Tracker

A local, teacher-facing demo for recording student reflections across **Independence**, **Number**, and **Complexity**. The three interactive Stacks preserve the paper rubric's five levels, pastel colors, labels, bottom headings, and top-to-bottom order.

**Current implementation: M1-R1.1.** M1-R1's interface and single-editor model are retained, with targeted protection for pending edits during lock/BFCache recovery. See the [recovery fix](docs/M1_R1_1/FIX_SUMMARY.md) and [current regression results](docs/M1_R1_1/TEST_REPORT.md). M2 remains out of scope.

## Run locally

Requires Node.js 24.13.1 or a compatible newer LTS release and npm. From the project root:

```powershell
npm ci
npm run dev
```

Open [Stacker](http://127.0.0.1:8157). The server binds to the local machine only. Port 8157 is strict; if occupied, use `npm run dev -- --port 8158` without stopping unrelated services.

## Try the demo

1. Start with **Class 5A → Emily Chen → Lesson 3, Animals → In Class**.
2. The selected labels are **memorise / 11-20 / sentence**.
3. Select a different level in each Stack. Each dimension is independent; clicking the same level keeps it selected.
4. Switch to **After Class** to see its separate **make it up with help / 21-50 / sentence** record.
5. Switch students or lessons, then reload. Changes and navigation are restored.
6. Use a Stack's **Clear** button to remove one choice; **Clear phase** asks before removing all three.

Use Tab to enter a Stack, arrow keys to select adjacent levels, Home/End for the top/bottom, and Space/Enter to select. Selected levels have a dark outline, checkmark, and accessible checked state.

The student list supports case-insensitive search and can be collapsed for iPad. On phones the Stacks appear vertically. Lesson cards scroll horizontally and keep the current lesson visible.

## Demo data and storage

- Two fictional classes: 5A with 30 students and 5B with 10; six lessons per class.
- Partial, completed, and empty records. Both phases must be complete for a lesson to count as complete.
- Null means unrecorded; levels are not converted into grades, averages, or rankings.
- Schema-v2 assessment data in `localStorage` under the historical `stacker.demo.v1` key, keyed by student, lesson, and phase. Valid v1 data migrates on the next successful edit. Navigation is stored separately in per-tab `sessionStorage`.
- Saves happen immediately. A failed write keeps edits in memory and displays **Retry save**. Avoid closing or refreshing until saving succeeds.
- Recovery merges pending edits with the latest stored records. If another tab changed the same assessment, saving is explicitly blocked and local selections remain visible; Retry rechecks without choosing a winner. There is no automatic conflict-resolution UI. Reset is a confirmed reset of all demo data, not a merge operation.
- Corrupt/unsupported data is preserved, with editing disabled until loading succeeds or the user explicitly resets the demo.
- Use the reset icon in the top bar, then **Reset demo**, to restore the original fixtures. Cancel leaves changes intact.
- Only one tab may edit at a time, protected by an exclusive browser Web Lock. Other tabs explicitly show **Read-only** while remaining available for browsing. Close the editing tab and choose **Enable editing** in the other tab to reload the latest records and continue safely. Browser support for Web Locks is required to edit.
- Data stays in this browser and origin; clearing browser storage removes it. No accounts, server or multi-device sync. Failed saves remain in memory; closing/crashing that tab before a successful retry can still lose unsaved changes, so an unload warning is requested.

## Development checks

```powershell
npm run typecheck
npm run lint
npm run format:check
npm run test
npx playwright install chromium
npm run test:e2e
npm run build
npm run preview
```

Playwright starts the development server automatically and saves generated screenshots to the ignored `.local/screenshots/` directory. Build output goes to `dist/`.

On Windows, `node scripts/verify.mjs` performs a clean install, all checks, JSON audits and a production-preview browser check. Stop this project's development server first. It saves command logs, measured viewports and data-integrity results under `.local/r1/verification/`; M1-R1 screenshots are in `.local/r1/screenshots/`. Development port 8157 and preview port 8158 must be available. Do not stop unrelated services.

For the targeted recovery regression, run `node scripts/verify-recovery.mjs`. This runs the required checks, all existing and new tests, a build, and actual Chromium history-navigation probes. Results are saved in `.local/r1-1/verification/`. The BFCache probe uses the full bundled Chromium (`channel: 'chromium'`), an ephemeral localhost port, and records real `pageshow.persisted` values; it distinguishes cached recovery from ordinary page reconstruction.

## Architecture

- Vue 3, TypeScript strict mode, Vite, Pinia, Tailwind CSS, and Lucide (`@lucide/vue`, the maintained successor to `lucide-vue-next`).
- `src/domain/assessment.ts`: shared rubric, colors, ordering, and completion rules.
- `src/components/`: reusable Stacks, navigation, status, and confirmation dialog.
- `src/stores/tracker.ts`: selection and recording behavior.
- `src/repositories/localStorage.ts`: validated, versioned persistence boundary.
- Vitest and Vue Test Utils for domain, store, and component checks; Playwright for real Chromium workflows and viewport checks.

See [M1 implementation](docs/M1_IMPLEMENTATION.md), [M1 test report](docs/M1_TEST_REPORT.md), [M1-R1 completion report](docs/M1_R1_COMPLETION_REPORT.md), [dependency audit](docs/DEPENDENCY_AUDIT.md), and the unchanged [product plan](docs/PROJECT_PLAN.md).

## Privacy and scope

Only fictional students are included. The supplied paper screenshot is a visual reference and is **not copied into this repository**. Reference material, local evidence, credentials, browser output, dependencies, and build output are ignored by Git. No analytics, external runtime services, or external fonts are used.

This implements the local core assessment workspace. Comparison charts, reflection text fields, student/lesson administration, formal scoring, backend services, and deployment remain outside this change. GitHub delivery uses `feature/m1-core` for review against `main`; no public website deployment or automatic merge is included.
