# Performance measurements

Windows, Playwright Chromium 160.0.8195.19, isolated pages, Vite development server, 1440 × 900. Run `node scripts/measure-m3.mjs` while the local development server is listening on 8157. Raw values and nearest-rank quantiles are in `verification/performance_results.json`. Times below are milliseconds, rounded to one decimal. No network storage is involved.

The fictional fixtures fill both phases for every student and lesson, with short multilingual teacher notes. The empty alternate classroom is used for the class round trip. Each UI measurement includes automation and two animation frames. Dashboard means a warm page reload through first rendered roster row. Class means switching to the empty class and back. Search alternates a partial name and clearing it. Stack means a numeric key on an existing assessment, including synchronous save. Next means Enter and a verified single-student advance.

| Operation        |   n | 30 mean |   P50 |   P95 |   Max | 100 mean |   P50 |    P95 |    Max |
| ---------------- | --: | ------: | ----: | ----: | ----: | -------: | ----: | -----: | -----: |
| Overview         |   6 |   304.8 | 268.1 | 479.7 | 479.7 |    520.5 | 449.9 | 1007.1 | 1007.1 |
| Lesson           |  12 |    74.9 |  66.6 | 133.9 | 133.9 |     82.7 |  82.9 |  111.2 |  111.2 |
| Class round trip |  12 |    92.2 |  83.4 | 238.0 | 238.0 |    126.6 | 117.7 |  149.5 |  149.5 |
| Search           |  12 |    45.5 |  33.7 |  84.3 |  84.3 |     50.4 |  50.3 |   51.9 |   51.9 |
| Stack            |  20 |    48.9 |  47.9 |  54.3 |  64.0 |    158.4 | 164.1 |  169.3 |  182.1 |
| Save & Next      |  20 |    35.7 |  33.3 |  49.9 |  49.9 |     70.6 |  67.2 |   84.2 |   92.7 |
| Storage read     |  20 |     0.1 |   0.1 |   0.2 |   0.3 |      0.7 |   0.7 |    1.5 |    1.7 |
| Storage write    |  20 |     1.4 |   1.3 |   2.2 |   2.3 |     27.7 |  25.8 |   32.4 |   51.2 |
| JSON stringify   |  20 |     1.9 |   1.7 |   2.4 |   3.3 |     19.5 |  18.1 |   25.3 |   29.6 |
| Full validation  |  20 |     2.8 |   2.3 |   4.5 |   5.3 |     16.6 |  15.7 |   23.1 |   35.2 |

## Storage limits

- 30 × 20 × 2 gave 1,200 assessments, 326,733 UTF-8 bytes and 320,733 UTF-16 code units. Another 4,921,344 ASCII characters fit in a separate quota probe key.
- 100 × 40 × 2 gave 8,000 assessments, 2,160,726 bytes and 2,120,726 code units. Another 3,121,152 ASCII characters fit.
- Binary search within 1,024 characters put the limit near 5.24 million code units in both isolated contexts. Both reached QuotaExceededError with the original saved document intact. The test removed only its own probe key. Quota varies by profile and browser. Backup copies and long reflections can exhaust it earlier.

The 30-student P95 values met the 100 ms Stack, 300 ms Next and 500 ms lesson targets. The expanded Stack path exceeded 100 ms. Full validated document writes and readback remain synchronous. The larger fixture demonstrates short-note operation only. Larger deployments need separate capacity testing and a persistence design review.
