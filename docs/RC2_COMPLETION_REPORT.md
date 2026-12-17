# Stacker 1.0.0-rc.2

The release candidate adds an isolated fictional 2026 school year for 85 pupils across 5A, 5B and 5C. Each class has four eight-lesson terms. The 4,814 stored assessments include 4,577 complete records. The sample demonstrates gaps, mixed phase outcomes and 102 after-class submissions following absence.

## Review path

1. Extract the complete Windows ZIP into a new directory. Stop any previous Stacker instance using that copy's own Stop command. Start RC.2 and open `http://127.0.0.1:8159`.
2. Choose **Explore sample data**, then **Load full-year sample data**. Check the 2026 banner. Compare Emily Chen's lesson 3, Animals.
3. Open Progress, choose All Terms and compare Sophie Anderson, Ethan Davis and Chloe Taylor. Open Analytics to view 32 lessons. Distribution and class metrics describe the selected lesson.
4. Open 5A lesson 32 and try the 12 incomplete classroom entries. Confirm a sample reset only when ready to discard annual sample edits. Return to normal records with **Return to my records**.

## Engineering scope

PR #5 was already merged. The base is main at `2ea9b080185bed302243d8291fe82484bae40d7c`, including accepted RC.1 `f6f3ebb2d26d0e6d31f7c52c8746d50b3061b648`. The branch is `release/v1.0.0-rc.2`. V4, assessment rules, the original three stacks, official analytics calculations and earlier fixtures remain in place. The sample entry and report views expose the longer calendar. Portable guides and bilingual extraction advice cover offline use.

The evidence ZIP records final commit, remote branch, draft PR, tested revision and Windows ZIP digest separately from the committed reports. It contains the source tree, input snapshot, independent CSVs and checks, performance samples, browser captures and Windows logs. See [design](DATASET_DESIGN.md), [audit](DATA_QUALITY_REPORT.md), [isolation](DATASET_ISOLATION.md), [performance](PERFORMANCE_REPORT.md) and [tests](TEST_REPORT.md).

## Limits

This is synthetic data for demonstration. Japanese and English teaching material needs educator review. Browser storage is origin-specific, shared across workspaces and subject to quota. It stays on the computer in the browser profile. The portable folder does not carry those records. Synchronous writes remain measurable. Windows checks use a local x64 host and controlled Chromium profiles. Default-browser association and other machines remain outside the automated checks. Independent acceptance is pending.
