# M3 engineering verification

The baseline was merge commit `ceb79b4ad7dd7a67468b44eaa77753e79a5ee10d`, containing M2-R1 `48ec82b65e3ff051dfdbcf7a663e805332dbc588`. The unmodified checkout passed 119 Vitest and 59 browser tests. All browser runs used isolated fictional data.

| Layer     | Retained | Added | Passed | Failed | Skipped |
| --------- | -------: | ----: | -----: | -----: | ------: |
| Unit      |      107 |    27 |    134 |      0 |       0 |
| Component |       12 |     3 |     15 |      0 |       0 |
| Browser   |       59 |    16 |     75 |      0 |       0 |
| Total     |      178 |    46 |    224 |      0 |       0 |

Vitest reported 16.79 seconds. Playwright reported 172.98 seconds with two workers and no flaky cases. The two test commands including startup took 18.68 and 174.92 seconds. Type checking, lint, formatting, clean npm install and production build passed. The production preview on 8158 accepted 5, 4, 3, Enter, restored Jack after reload and showed Emily's matching labels. No preview console errors or page exceptions were observed.

## Cases and evidence

- Existing storage assertions, failure injection and recovery probes now target V4 and the corresponding backup key. Legacy migration inputs remain in the suite. The V1 and V2 sets each retain 60 records. All 153 V3 records and catalog rows match the original fields. Backup, quota, malformed data, duplicate keys, invalid references and readback failures are covered.
- The 60-record UI exercise starts with an exact count and existing notes. For each zero-based student index i, use n = i + 10 in class and n = i + 40 after class. The three levels are 1 + n mod 5, 1 + floor(n / 5) mod 5 and 1 + floor(n / 25). The first round uses the keyboard and the second uses the Stack controls. The test checks the student and position at every step, all 60 keys after reload, every roster badge and both original values for 90 Compare rows.
- A separate mixed roster exercises 22 completed, 3 partial, 3 unrecorded and 2 absent in class. After class has 25 completed, 2 partial and 3 unrecorded. One absent student completes makeup work. Search, filtered movement, Skip, Previous, marking and removing an absence and reopening Compare are exercised together.
- Tests cover repeated mounting, keypad mapping, Tab, arrows, Backspace, Enter, double submissions, S, Escape, mixed mouse input, multilingual text, simulated composition and modal suppression. Student 15 stays selected during write failure, pending count, over-limit input and composition. Retry persists without automatic advancement.
- The two-tab recovery tests inject lifecycle events with real Web Locks. Production Chromium 160.0.8195.19 also made real history returns. The Quick Entry probe observed two disabled-cache controls, two additional uncached save returns, and two trusted same-document hits with persisted=true, one for Save & Next and one for Mark absent. The recovered editor paused, the dialog expired, and both saved snapshots were unchanged. The existing clean and pending history probes also both hit BFCache with caching enabled.

## Issues found during development

The first mixed test matched both the launch and confirmation controls. It now targets the dialog explicitly. Formatting a multi-statement Vue handler broke template parsing, so resume has a named function. Numeric keypad events needed physical code handling. The queue reload check now compares rendered text consistently. A performance loop originally attempted lesson selection in the empty comparison class and now measures the complete return trip. All corrections preceded the passing final run.

## Dependencies

The full npm audit reported four moderate entries in editorconfig, glob, js-beautify and minimatch. Production-only audit reported zero. No packages or lockfile versions were changed. The audit JSON is retained for review.
