# Stacker M1-R1 Completion Report

## Scope and result

Functional, Visual, Data Integrity and Engineering checks: **PASS**, with the limitations below. This report covers the tested code. Final GitHub/ZIP delivery identifiers and post-archive verification are recorded separately in the evidence package and final delivery message; no circular/self-referential commit or ZIP hash is embedded here.

## Active Lesson investigation

Reproduced in the pre-R1 build. There was always exactly one aria-current=true and the panel already showed Daily Routine after switching 3→6, but the old card retained its full green background and inset shadow in the first animation frame. At 60ms it was still fading; at 280ms it was clear. Root cause: inherited 180ms CSS transitions on background, border and shadow. No data-key mismatch was found.

Removed transitions from lesson cards; retained neutral hover and distinct keyboard focus. Regression sequence 3→6→1→4→3 verifies ID, topic, date, phase, selections, status and save target at each step, plus old-card hover, immediate refresh and rapid edits. Immediate final observation: {"activeCount":1,"oldShadow":"none","oldTransition":"0s","newTopic":"Daily Routine"}. Visual review also caught stale Stack borders when switching to an empty context: Stacks are now keyed by student/lesson/phase and only backgrounds transition.

## UI

Preserved brand, logo, green theme, tagline and information architecture. Empty tiers use 75% original color, unselected tiers in a selected Stack 40%, selected tiers 100%. Borders occupy a fixed 2px; check icon is 20px. Text opacity and tier geometry remain stable. Helper sizes and Clear hit areas increased. Height ≤850px triggers compact desktop/tablet spacing with 48px tiers; comfortable layouts remain at larger viewports.

| Viewport  | Tier height | Stack top Y             | Bottom tier Y           | Heading bottom Y         | All tiers / titles | Overflow | Scroll for core | Result |
| --------- | ----------- | ----------------------- | ----------------------- | ------------------------ | ------------------ | -------- | --------------- | ------ |
| 1920×1080 | 68px        | 557.5 / 557.5 / 557.5   | 929.5 / 929.5 / 929.5   | 977.5 / 977.5 / 977.5    | Yes / Yes          | No       | No              | PASS   |
| 1440×900  | 52px        | 520.5 / 520.5 / 520.5   | 812.5 / 812.5 / 812.5   | 860.5 / 860.5 / 860.5    | Yes / Yes          | No       | No              | PASS   |
| 1366×768  | 48px        | 417.6 / 417.6 / 417.6   | 681.6 / 681.6 / 681.6   | 723.6 / 723.6 / 723.6    | Yes / Yes          | No       | No              | PASS   |
| 1280×800  | 48px        | 417.6 / 417.6 / 417.6   | 681.6 / 681.6 / 681.6   | 723.6 / 723.6 / 723.6    | Yes / Yes          | No       | No              | PASS   |
| 1180×820  | 48px        | 417.6 / 417.6 / 417.6   | 681.6 / 681.6 / 681.6   | 723.6 / 723.6 / 723.6    | Yes / Yes          | No       | No              | PASS   |
| 1024×768  | 48px        | 417.6 / 417.6 / 417.6   | 681.6 / 681.6 / 681.6   | 723.6 / 723.6 / 723.6    | Yes / Yes          | No       | No              | PASS   |
| 390×844   | 60px        | 660.6 / 1110.1 / 1559.6 | 992.6 / 1442.1 / 1891.6 | 1042.1 / 1491.6 / 1941.1 | No / No            | No       | Yes             | PASS   |

## Tests

| Category  | Previous | Current | Passed | Failed | Skipped | Seconds |
| --------- | -------- | ------- | ------ | ------ | ------- | ------- |
| Unit      | 19       | 33      | 33     | 0      | 0       | 0.170   |
| Component | 4        | 6       | 6      | 0      | 0       | 0.140   |
| Browser   | 15       | 25      | 25     | 0      | 0       | 46.90   |

The 60-record test uses 180 UI selections and 60 distinct base-5 patterns, then checks persisted values and UI restoration. Single-writer Web Locks protect A: different students/lessons, B: different phases, C: stale/concurrent same-record attempts. Closing or crashing the editor releases the lock; the successor reloads the latest data before edits. Invalid/corrupt data is retained until explicitly reset.

## Acceptance checklist

### A. Functional — PASS

Startup; two classes; 40 fictional students; six lessons each; student search and empty state; class/student/lesson switching; unique Active Lesson; independent phases; default demo; Stack single selection/replacement; dimension clear; confirmed phase clear; partial entry; completion calculation; confirmed demo reset.

### B. Visual — PASS

Original five tiers, five base colors and labels; strong selected emphasis; readable unselected/empty states; check icon separation; stable selection geometry; distinct hover/focus; aligned rows; desktop/tablet/mobile layouts; compact layout; readable controls. Initial-screen visibility passes all six desktop/tablet sizes. Mobile intentionally scrolls.

### C. Data integrity — PASS

Autosave; refresh; student/lesson/phase/same-name isolation; 30 students and 60 unique records; no duplicates; save failure/retry; incompatible/corrupt-data protection; multi-tab distinct-record and same-record protection; no silent overwrite. Failed storage writes remain explicitly unsaved in memory; abandoning a crashed unsaved tab cannot be guaranteed recoverable.

### D. Engineering — PASS with documented audit findings

Clean npm ci; typecheck; ESLint; formatting; unit/component/browser tests; production build and preview; console checks; dependency review; implementation/testing/UI/integrity documentation. Four moderate transitive development findings remain because no compatible patched release exists in the current dependency ranges. Production audit: zero findings.

### E. Delivery — post-commit verification

Commit, push, remote-SHA comparison and PR are captured in evidence git/; before/after screenshots and source are included; MANIFEST and extracted ZIP checks are emitted by scripts/package-evidence.py. The final user-facing report supplies actual completion status, archive size and SHA256 after these operations. No auto-merge or public deployment.

## Limitations and M2 readiness

NOT VERIFIED: physical iPad, Safari/Firefox, screen-reader behavior and teacher trial. Only one editable tab is supported; read-only tabs can browse. Browser storage is local, has no server backup, and cannot make failed writes durable. Development dependency risks are documented rather than force-overridden.

The domain, components and repository boundary are ready for a separate M2 review. M2 has not started and remains subject to independent acceptance.
