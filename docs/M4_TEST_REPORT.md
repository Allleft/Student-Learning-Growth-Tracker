# M4 verification

Base main at `96ff6737fec243cbe25d18ca470a3c15ae3e2452` includes accepted M3-R1 `ee0131328e6660eec9658cd18cb81220d07565b4`. The before-change run passed 157 Vitest cases and 96 Chromium cases. Test contexts and fixtures are isolated.

| Suite     | Existing | Added | Passed | Failed | Skipped |
| --------- | -------: | ----: | -----: | -----: | ------: |
| Unit      |      134 |    21 |    155 |      0 |       0 |
| Component |       23 |     0 |     23 |      0 |       0 |
| Browser   |       96 |     8 |    104 |      0 |       0 |
| Total     |      253 |    29 |    282 |      0 |       0 |

Playwright reported zero flaky tests. Vitest reported 13.78 s, Playwright 206.956 s. The two command durations including startup were 15.688 s and 208.822 s (224.510 s total). Performance samples, Python calculations, production checks and history probes are separate and do not inflate these counts.

## Reproduce on Windows

Install Node 24.13.1 and npm 11.8. Use `npm ci` and ensure the Playwright Chromium binaries are installed. Run `node scripts/verify-m3.mjs`. This existing runner invokes typecheck, lint, format:check, Vitest, Playwright with two workers, production build and the two independent history probes. Run `py -X utf8 scripts/check-m4.py` to repeat the [independent calculations](M4_STATISTICAL_VALIDATION.md). See the README for the performance and preview commands.

Clean install, typecheck, lint, formatting, tests and build passed. The final build emitted no chunk warning. All four enabled history scenarios (save, attendance, exact number, Progress) observed trusted persisted returns. A second tab changed the saved Independence level from 2 to 5 and the restored Progress card reflected it. The independent recovery probe also confirmed actual cache restoration both with and without a pending edit. The default disabled runs used regular navigation and are marked NOT VERIFIED for actual cache use.

M1–M3 checks include 30 students, 60 phase records, 180 selections, ten exact count conflicts, confirmation and cancellation, keyboard progression, mixed absences, migrations V1–V3 to V4, retained drafts, stale actions, archive and restore. M4 checks use a new pupil and lesson through Quick Entry, Compare, both reports, edits, attendance changes, archive, restore and reload. Additional cases cover zero denominators, differing contributors, raw data integrity, cross-tab changes, quota, isolated samples and viewports.

The production preview on 8158 passed in Chromium 160.0.8195.19, including Quick Entry and chart lazy loading. No console errors or page exceptions were observed by the M4 browser guards, preview and performance probes. Firefox and WebKit are NOT VERIFIED because the binaries were unavailable. See the [UI review](M4_UI_REVIEW.md).

## Findings during development

The first data-point test used an SVG index that changed after hover. Keeping screen coordinates fixed verified the intended lesson. A test also needed to navigate through Students before reopening Progress. The performance probe originally waited for a zero-height grid line and used repeated dates outside its filter. It now waits for a data point and uses distinct lesson dates. Two Vue templates needed a second formatting pass. The Python verifier now uses JSON-compatible string keys for level IDs on repeat reads. Two consecutive recomputations passed against the existing expected data.

`npm audit --json` reported four moderate findings in the development chain (editorconfig, glob, js-beautify and minimatch). `npm audit --omit=dev --json` reported zero findings. No forced upgrades were applied. The only new direct runtime dependency is echarts 6.1.0, with zrender 6.1.0 and tslib 2.3.0 added to the lockfile.
