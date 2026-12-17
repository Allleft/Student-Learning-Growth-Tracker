# M3-R1 root cause

## Reproduction

The baseline was `cce3ab5150820fe1fbed59ee5044260a550b90ad` on `feature/m3-quick-entry`. A fresh Playwright Chromium 160.0.8195.19 profile opened the local application. In Students, the teacher applied an actual count of 12 to Emily Chen's Lesson 3 In Class record. In Lessons, Quick Entry started at Emily. The probe used real button clicks and keyboard events. It read the same V4 key `student-1:5a-lesson-3:inClass` at every step, including after reload.

| Action           | Baseline persisted levels | Active dimension    | Student |
| ---------------- | ------------------------- | ------------------- | ------- |
| Start            | 2 / 3 / 2, count 12       | Independence        | Emily   |
| 2, 2             | 2 / 3 / 2, count 12       | Number, dialog open | Emily   |
| Confirm          | 2 / 2 / 2, count null     | Number              | Emily   |
| 5                | 2 / 5 / 2, count null     | Complexity          | Emily   |
| Enter and reload | 2 / 5 / 2, count null     | Independence        | Jack    |

## Why it happened

Quick Entry used the same position for the focus outline and the destination of the next digit. Choosing a conflicting Number correctly paused the position. The tracker then consumed the one-use confirmation, updated Number and cleared the incompatible count. The caller received no completion signal. The next digit therefore replaced Number a second time. Existing Complexity was still populated, so the three-level completeness check accepted the wrong record.

A closed dialog alone cannot distinguish a successful write from cancellation, expiry, baseline rejection or a failed write. Looking at the three filled levels also cannot establish which operation just completed.

## Related finding

The original 300 ms guard applied to Save & Next alone. A physical double-click in the automated browser moved Skip and Next incomplete from Emily to Olivia, bypassing Jack. Previous moved from Lucas to Jack, bypassing Olivia. Save & Next already moved only once. See `verification/before_reproduction.json` and `verification/after_verification.json` in the separate evidence package for the recorded transitions.
