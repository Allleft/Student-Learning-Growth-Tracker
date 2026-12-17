# Measuring the full-year sample

Windows x64, bundled Node v24.13.1, Chromium via Playwright, 1440 × 900. The production staging build on port 8159 used the same application sources as the independent build. Other checks were running on this host. For the final extraction measurements use `verification/performance_portable.json` in the evidence package. The staging data below is in `verification/performance_stage.json`.

Run `node scripts/measure-year.mjs portable` against a running RC.2 package. Use `node scripts/measure-year.mjs dev` with the local development server on 8157 to compare. Both runs use isolated browser contexts. Timings include the browser action, assertions or element waits and two animation frames. Each cycle starts with a reload and ends with a confirmed reset and exact seed comparison. The student view opens from Analytics. Quick Entry uses a number key and Enter. Time for opening the reset dialog is excluded.

| Action (ms)     |  Mean |   P50 |   P95 |   Max |
| --------------- | ----: | ----: | ----: | ----: |
| Students        | 180.6 | 166.3 | 256.9 | 256.9 |
| Progress        | 303.2 | 250.0 | 639.1 | 639.1 |
| All Terms       | 131.4 | 133.4 | 162.1 | 162.1 |
| Class Analytics | 233.5 | 200.2 | 398.9 | 398.9 |
| Stack selection | 280.7 | 254.9 | 349.8 | 349.8 |
| Save & Next     | 143.6 | 128.1 | 252.2 | 252.2 |
| Class switch    | 115.3 | 103.6 | 227.7 | 227.7 |
| Demo reset      | 407.6 | 372.8 | 545.4 | 545.4 |
| Reload          | 567.0 | 539.2 | 669.1 | 669.1 |

The initial load and seed took 1,272.7 ms in one observation. Each table row has ten samples. Nearest-rank P95 therefore equals the maximum. The synchronous V4 write still serialises the full snapshot. Selection can pause for a fraction of a second and reload and reset cost more. Results depend on browser, CPU load, storage and profile size. No teacher device latency guarantee is implied.
