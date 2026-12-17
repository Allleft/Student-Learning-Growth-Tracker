# M1 / M1-R1 implementation

Stacker is an English, local-only teacher workspace built with Vue 3, TypeScript, Vite, Pinia, Tailwind CSS and Lucide. The original paper assessment image is not included in the repository. The existing [product plan](PROJECT_PLAN.md) remains the product roadmap; M2 features are not implemented.

## Components and domain

`AppHeader` supplies class navigation, demo/save status and reset. `StudentSidebar` provides search and stable student-ID selection, including ID disambiguation for duplicate names. `StudentProfileHeader` shows the selected student. `LessonNavigation` renders the class lessons with phase statuses and automatically scrolls the selected card into view. `AssessmentPanel` binds one lesson and phase to three independent `AssessmentStack` instances; `StackLevelButton` implements each radio option. Native `ConfirmDialog` handles destructive clear/reset actions.

The shared rubric is `src/domain/assessment.ts`. Levels descend 5→1 with widths 70%, 77.5%, 85%, 92.5%, 100%. Original labels are unchanged, including the paper's hyphens in numeric ranges. Base colors are #C9DAF8, #FFF2CC, #D9EAD3, #F4CCCC and #FCE5CD. Empty stacks blend 75% base color with white; unselected tiers in a selected stack use 40%; selected tiers use 100%, a fixed 2px dark green border and a 20px check icon. All text remains fully opaque. Keyboard navigation, visible focus and reduced-motion settings are supported.

## Data and state

Fixtures contain two classrooms, 40 fictional students (30 in 5A, 10 in 5B), and six lessons per classroom. Student IDs are separate from names. Lessons have ID, classroom ID, number, topic, date and term. Assessment values are three nullable ordered levels. The stable business key is `studentId:lessonId:phase`. A complete phase has all three levels; a complete lesson has both phases complete. No marks or grades are inferred.

Pinia owns navigation and assessment state; components emit changes through explicit store actions. Saving captures the current composite key synchronously. M1-R1.1 tracks each pending record with its original baseline and desired value. Recovery and Retry load validated current records and overlay only pending keys; same-record conflicts explicitly block writing while preserving both versions. Dirty/errors clear only after a successful write. Confirmed Reset discards pending edits only after its replacement write succeeds. `beforeunload` requests a browser warning while unsaved edits exist. Closing/crashing or non-cached navigation despite that warning can lose memory-only edits; no durability is claimed when storage rejects writes. See the [recovery root cause](M1_R1_1/ROOT_CAUSE.md) and [fix details](M1_R1_1/FIX_SUMMARY.md).

## Storage and cross-tab protection

The historical LocalStorage key remains `stacker.demo.v1` to find existing data, but the persisted payload now has **schema version 2**: `{ version: 2, records }`. Valid schema-v1 snapshots remain readable and are migrated on the next successful assessment save. An internal normalized snapshot retains the original UI shape; it is not the persisted v2 format.

Navigation uses the separate `stacker.navigation.v1` **SessionStorage** key. Each tab can navigate independently and restores its own selection on reload. Schema, levels, identifiers, class membership and duplicate JSON keys are validated. Invalid JSON, unsupported versions and invalid records are never silently replaced. Reset changes only Stacker keys; unrelated storage remains untouched.

A browser **exclusive Web Lock** named `stacker.assessments.editor` is held for the editing document's lifetime. Only its holder may save, clear or reset assessments. Other tabs show an explicit read-only notice, disable editing and receive current records through storage events while preserving their own navigation. Close the editing tab, then choose **Enable editing** in the other tab; it reloads shared data under the lock before enabling writes. No forced takeover is offered. Storage events provide display updates, not mutual exclusion. Browsers without Web Locks fail closed into read-only mode.

The browser releases locks when a page or renderer exits. Refresh and renderer-crash recovery are covered by real Chromium tests. Page lifecycle handlers release/reacquire on pagehide/pageshow and dispose listeners with the store. M1-R1.1 invalidates stale lock callbacks with lifecycle epochs and awaits release before reacquisition. Actual Chromium BFCache restores and ordinary non-cached navigation are separately measured in the [current test report](M1_R1_1/TEST_REPORT.md). Reference behavior: [Web Locks request](https://developer.mozilla.org/en-US/docs/Web/API/LockManager/request) and [tab-local SessionStorage](https://developer.mozilla.org/en-US/docs/Web/API/Window/sessionStorage).

## Layout

The existing green brand and page architecture are retained. Lesson selection changes immediately: transitions are intentionally disabled on lesson cards to prevent the previous active card fading out in green. Hover is neutral; keyboard focus is a separate blue outline.

Stack instances are keyed by student, lesson, phase and dimension so context changes cannot carry a previous selection's animated appearance into a new record. Within a Stack only background color transitions; selected borders and checks update immediately.

Desktop/tablet viewports at most 850px high use reduced navigation/profile spacing, compact lesson cards, and 48px tiers. Comfortable layouts remain at 1440×900 and 1920×1080. Below 701px, stacks arrange vertically; the assessment heading retains student and phase context while scrolling. The sidebar can collapse and its roster scrolls independently. No application scale or CSS zoom is used.

## Structure and future integration

- `src/components/`: UI and accessibility semantics.
- `src/domain/`: rubric and completion rules.
- `src/fixtures/`: deterministic fictional data.
- `src/repositories/`: schema validation and serialization.
- `src/stores/`: navigation, editing lock, persistence and recovery.
- `tests/unit`, `tests/components`, `tests/e2e`: domain, store, component and real-browser coverage.
- `scripts/verify.mjs`: clean-install verification and evidence logs.

M2 can reuse these component/domain boundaries. A future server must replace the storage boundary with authorization, durable writes, record revisions and conflict handling. Comparison, reflection fields, student/lesson CRUD, Quick Entry, analytics, backend and public deployment are outside M1-R1. Physical iPad, Safari/Firefox, assistive technology and teacher trials remain unverified.
