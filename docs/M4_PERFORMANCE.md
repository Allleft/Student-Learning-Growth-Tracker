# M4 performance measurements

Windows, Chromium 160.0.8195.19, 1440 × 900. Run `node scripts/measure-m4.mjs` with the Vite development server on 8157. Values are milliseconds. Synthetic records contain short multilingual notes. Each UI timing includes Playwright action overhead and two animation frames. Storage samples are taken within the page. First opens follow reloads in the same context, including lazy loading, with browser and server caching possible. They are not five independent cold network starts. Repeat opens alternate workspaces without reload. Term switching alternates populated and empty terms. The chart measurement returns from Table to a visible SVG point. Percentiles use nearest rank, so small samples have P95 equal to maximum.

## 30 students × 20 lessons

1,200 assessments, 326,733 UTF-8 bytes.

| Operation           |   n |  Mean |   P50 |   P95 |   Max |
| ------------------- | --: | ----: | ----: | ----: | ----: |
| Storage read        |  20 |   0.1 |   0.1 |   0.3 |   0.3 |
| Storage write       |  20 |   1.2 |   1.2 |   1.7 |     2 |
| JSON serialization  |  20 |   1.8 |   1.7 |   2.4 |   2.5 |
| Snapshot validation |  20 |   2.5 |     2 |     4 |   4.3 |
| Students load       |   5 | 293.5 | 297.5 | 482.3 | 482.3 |
| Progress first      |   5 | 472.1 | 308.8 |  1050 |  1050 |
| Lessons load        |   5 | 199.1 | 181.8 | 269.2 | 269.2 |
| Analytics first     |   5 | 117.1 | 100.8 | 167.5 | 167.5 |
| Quick Entry level   |  20 |  49.2 |  48.2 |  56.8 |  64.2 |
| Save & Next         |  20 |  33.6 |  33.4 |  34.6 |  37.4 |
| Student switch      |  10 |    75 |  67.4 |  84.6 |  84.6 |
| Term switch         |  10 |  43.4 |  49.1 |    51 |    51 |
| Change date         |  10 |  39.4 |  33.5 |  50.4 |  50.4 |
| Chart from table    |  10 |  87.9 |  88.1 |  89.2 |  89.2 |
| Lesson distribution |  10 |  32.7 |    33 |  33.8 |  33.8 |
| Level list          |  10 |  81.7 |  83.4 |  84.2 |  84.2 |
| Progress repeat     |  50 | 108.2 | 107.2 | 127.2 | 133.6 |
| Analytics repeat    |  50 |  85.7 |  80.3 | 112.9 | 129.5 |

## 100 students × 40 lessons

8,000 assessments, 2,160,726 UTF-8 bytes.

| Operation           |   n |  Mean |   P50 |   P95 |   Max |
| ------------------- | --: | ----: | ----: | ----: | ----: |
| Storage read        |  20 |   0.6 |   0.5 |   1.4 |   1.5 |
| Storage write       |  20 |  19.7 |  18.4 |    30 |  30.5 |
| JSON serialization  |  20 |  14.6 |  12.7 |  20.2 |  24.2 |
| Snapshot validation |  20 |  11.2 |   9.9 |    17 |  17.3 |
| Students load       |   5 | 353.9 | 331.6 | 443.7 | 443.7 |
| Progress first      |   5 | 242.7 | 200.5 |   400 |   400 |
| Lessons load        |   5 | 338.8 | 331.5 | 364.6 | 364.6 |
| Analytics first     |   5 |   124 | 118.4 | 150.8 | 150.8 |
| Quick Entry level   |  20 |   146 |   148 | 156.6 |   164 |
| Save & Next         |  20 |  66.6 |  66.5 |  67.7 |  67.8 |
| Student switch      |  10 |  84.6 |  67.5 | 110.1 | 110.1 |
| Term switch         |  10 |  74.8 |  50.2 | 100.6 | 100.6 |
| Change date         |  10 |  50.9 |    50 |    58 |    58 |
| Chart from table    |  10 | 102.5 | 101.1 |   114 |   114 |
| Lesson distribution |  10 |    49 |    50 |  50.5 |  50.5 |
| Level list          |  10 |  91.9 |  84.4 | 101.4 | 101.4 |
| Progress repeat     |  50 | 119.9 | 115.3 | 157.1 | 166.1 |
| Analytics repeat    |  50 | 114.2 | 112.8 |   130 |   146 |

## Interpretation

Normal first Progress met the 800 ms goal at median but missed it at the tail (1,050 ms). First Analytics stayed below 1,000 ms. Warm opens, student switches and filters stayed below 300 ms in this run. The first workload can incur dev module setup. The two first-open runs cannot establish a size effect.

Compared with the M3 P95 references, the 30-student level selection went from 54.3 to 56.8 ms and Save & Next from 49.9 to 34.6 ms. At 100 students the corresponding figures went from 169.3 to 156.6 ms and 84.2 to 67.7 ms. These single-machine measurements include scheduling noise. Synchronous serialization, validation and writes grow with the dataset. The original snapshot survived the isolated quota probe. No lock, conflict check or validation was bypassed.

## Lifetime

Each size ran 50 Progress and Analytics cycles. A single chart SVG and one active observer were required in Progress, with no chart and no active observer after exit. Both runs finished with 66 created and 66 disconnected observers including setup, zero late callbacks and zero captured errors. At the ten-cycle checkpoints from 10 to 50, the post-GC listener count stayed at 58. DOM nodes held at 1,207 and 1,887 respectively. Post-GC heap rose from 14,158,864 to 14,780,284 bytes and from 17,488,052 to 18,055,360 bytes across the complete runs. Small retained growth warrants longer observation. This bounded check cannot rule out slow leaks. Raw observations are in performance_results.json and chart_lifecycle_results.json.

## Production transfer

The preview probe observed only index assets for Students and Quick Entry. Class Analytics added Reports. Opening a personal chart then loaded TrendChart and chart-renderer. The table uses file bytes and Node gzipSync, which can differ slightly from the Vite size estimator.

| JavaScript     | Raw bytes | gzip bytes |
| -------------- | --------: | ---------: |
| Entry          |    175659 |      61916 |
| Reports        |     20104 |       6689 |
| TrendChart     |    339286 |     114430 |
| chart-renderer |    180705 |      60511 |
| Chart pair     |    519991 |     174941 |

The bundle numbers describe production output. UI timing samples above describe local development.
