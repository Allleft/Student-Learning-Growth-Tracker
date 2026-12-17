# Stacker · Student Learning Growth Tracker

**Stacker 1.0.0-rc.2** is a local Windows demo candidate for fictional data only. See [dataset design](docs/DATASET_DESIGN.md), [five-minute walkthrough](docs/FIVE_MINUTE_DEMO_EN.md), [build instructions and verification](docs/RC2_COMPLETION_REPORT.md).

Teachers can extract the separate Windows ZIP and double-click **Start Stacker.cmd**. Keep the window open and visit **http://127.0.0.1:8159**. Use **Stop Stacker.cmd** when saved. The illustrated guides in the package work offline. Storage stays in that browser profile on that device. Other addresses, including localhost or ports 8157 and 8158, have separate data. Copying a ZIP cannot transfer records. Clearing site data can erase them.

A local, teacher-facing demo for recording student reflections across **Independence**, **Number**, and **Complexity**. The three interactive Stacks preserve the paper rubric's five levels, pastel colors, labels, bottom headings, and top-to-bottom order.

**2026 sample** — Choose **Explore sample data → Load full-year sample data**, then **Students → Progress → All Terms**. Explore 85 fictional students, three classes and 32 lessons per class. Each classroom has four terms. In Lessons, use 5A, Term 4, Final Presentation to try the unfinished queue. The full-year data uses its own `sample.2026.v1.` keys. Check the banner before resetting. Stop the previous Stacker copy before starting this version. Only one copy can use 8159.

**M4 adds individual Progress and class Analytics.** Choose **Explore sample data** to try two terms of fictional history without changing your normal records. Open Students → Progress for latest levels, a chart or table, matched changes and a timeline. Open Analytics to inspect the lesson distribution and its contributing students. All summaries use saved records.

[English walkthrough](docs/DEMO_GUIDE_EN.md) · [中文演示](docs/DEMO_GUIDE_ZH.md) · [Teacher trial](docs/TEACHER_USABILITY_CHECKLIST.md) · [Measures](docs/M4_ANALYTICS_SPECIFICATION.md) · [Verification and reports](docs/M4_COMPLETION_REPORT.md)

**M3 adds a Lessons workspace, Quick Entry and attendance.** Students remains the default for individual records. Open Lessons for a class overview and choose Quick Entry. Try 2, 3, 2, Enter. The first three keys select the rubric and Enter checks the saved assessment before advancing. Choose Skip for partial work. Marking an in-class absence keeps existing work and allows a later makeup.

See the [implementation](docs/M3_IMPLEMENTATION.md), [Quick Entry guide](docs/M3_QUICK_ENTRY.md), [attendance rules](docs/M3_ATTENDANCE.md), [schema](docs/M3_DATA_MODEL.md), [migration](docs/M3_MIGRATION.md), [integrity review](docs/M3_DATA_INTEGRITY_REVIEW.md), [UI review](docs/M3_UI_REVIEW.md), [tests](docs/M3_TEST_REPORT.md), [performance](docs/M3_PERFORMANCE.md) and [completion report](docs/M3_COMPLETION_REPORT.md). The [M2 implementation](docs/M2_IMPLEMENTATION.md) describes the individual workspace.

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
6. Use a Stack's **Clear** button to remove one choice; **Clear stack selections** removes the three levels and exact count while keeping the text. **Clear entire assessment** also removes the current phase’s text. Both require confirmation.
7. Add optional reflection, example and teacher notes below the Stacks. Enter a positive exact count and press Enter or **Apply count**. Resolve any range mismatch before saving.
8. Choose **Compare** to inspect both phases and their per-dimension differences. Use **Edit In Class** or **Edit After Class** to return to the relevant phase.
9. Use the plus and archive controls beside Students and Lessons. Use the ellipsis to edit or archive a specific student or the selected lesson. Filter by term in the top bar.

Use Tab to enter a Stack, arrow keys to select adjacent levels, Home/End for the top/bottom, and Space/Enter to select. Selected levels have a dark outline, checkmark, and accessible checked state.

The student list supports case-insensitive search and can be collapsed for iPad. On phones the Stacks appear vertically. Lesson cards scroll horizontally and keep the current lesson visible.

## Demo data and storage

The following describes the normal starter dataset. The extended sample has 16 lessons per class and separate local and session keys prefixed with `sample.`. Check the sample banner before using Reset. A reset affects the current dataset.

- Two fictional classes: 5A with 30 students and 5B with 10; six lessons per class.
- Partial, completed, and empty records. Both phases must be complete for a lesson to count as complete.
- Null means unrecorded; levels are not converted into grades, averages, or rankings.
- Schema V4 uses `stacker.data.v4`. A verified migration from V1, V2 or V3 keeps the source key and adds an empty attendance map. Close older app versions before upgrading. Read [migration](docs/M3_MIGRATION.md) before resetting.
- Stack selections save immediately. Text is marked pending on input and saved after 400 ms of inactivity or on leaving the field. A failed write keeps edits in memory and displays **Retry save**. Avoid closing or refreshing until saving succeeds.
- Recovery merges pending edits with the latest stored records. If another tab changed the same assessment, saving is explicitly blocked and local selections remain visible; Retry rechecks without choosing a winner. There is no automatic conflict-resolution UI. A confirmed reset replaces the selected workspace and removes its old active V1/V2 and V3 keys after the V4 write. It retains the pre-V4 migration backup.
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

On Windows, run `node scripts/verify-m3.mjs` from a clean install for the automated suite, production build and separate history probes. Run `py -X utf8 scripts/check-m4.py` after the unit tests to independently check the generated fixtures. With the development server running on 8157, run `node scripts/measure-m4.mjs` for isolated performance samples. Run `npm run preview -- --port 8158` after building and `node scripts/preview-m4.mjs` in a second terminal for production checks. M4 screenshots and metrics go under `.local/m4/`. The full suite logs remain under `.local/m3/verification/`. Older reports document their historical milestones.

## Architecture

- Vue 3, TypeScript strict mode, Vite, Pinia, Tailwind CSS, and Lucide (`@lucide/vue`, the maintained successor to `lucide-vue-next`).
- `src/domain/assessment.ts`: shared rubric, colors, ordering, and completion rules.
- `src/components/`: reusable Stacks, navigation, status, and confirmation dialog.
- `src/stores/tracker.ts`: selection and recording behavior.
- `src/repositories/localStorage.ts`: validated, versioned persistence boundary.
- Vitest and Vue Test Utils for domain, store, and component checks; Playwright for real Chromium workflows and viewport checks.

See [M1 implementation](docs/M1_IMPLEMENTATION.md), [M1 test report](docs/M1_TEST_REPORT.md), [M1-R1 completion report](docs/M1_R1_COMPLETION_REPORT.md), [dependency audit](docs/DEPENDENCY_AUDIT.md), and the unchanged [product plan](docs/PROJECT_PLAN.md).

## Privacy and scope

Only fictional students are included. The supplied paper screenshot is a visual reference and is **not copied into this repository**. Reference material, local evidence, credentials, browser output, dependencies, and build output are ignored by Git. No telemetry, external runtime services, or external fonts are used.

RC.2 is reviewed on `release/v1.0.0-rc.2` against `main`. Future work requires independent approval.
