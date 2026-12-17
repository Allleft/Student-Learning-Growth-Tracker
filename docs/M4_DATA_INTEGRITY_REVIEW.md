# M4 data integrity review

## Persisted versus editable

The V4 snapshot remains the business source. The tracker reads through the existing validator and exclusive Web Lock workflow. When it overlays a draft, it keeps the original baseline for conflict detection and separately remembers the latest persisted record for reporting. The computed report snapshot reverses pending overlays, including deleting an unsaved new key from its view. An unavailable student or lesson is excluded. Failed reads block analysis. Pending attendance remains a separate draft.

Opening a report can flush an earlier edit under the existing save rules. Failed saves keep their warning and retry action. The report tells the reader that unsaved work is excluded. A pending exact count needs Apply or Escape. Confirmation and Quick Entry must finish before changing workspaces. Successful saves update the report source. Storage events refresh other read-only tabs, and history restoration revalidates records.

## Read-only navigation

Reports never call localStorage directly. Chart and list actions carry IDs to the normal editor. Academic data is separate from tab navigation. A browser test traps writes to the V4 business key during report navigation and compares the original serialized data after chart, timeline, filter and drill-down operations. This covers timestamps as well as assessments, attendance, students and lessons.

## Sample boundaries

- Normal mode uses the existing keys, including stacker.data.v4. Sample mode is explicitly selected with Explore sample data or `?dataset=sample`. It uses sample.stacker.data.v4 and the same prefix for navigation, workspace, older keys and backups.
- Sample mode starts from a new fictional fixture. No normal record seeds the sample. Both modes use the same edit lock. Entering requires a writable, verifiable workspace and successful handling of pending edits. A failed sample initialization still allows a return to normal records.
- Reset affects the current namespace and requires confirmation. Only reset while the sample banner is visible during a demonstration. The namespaces share the browser origin quota. Isolation prevents overwriting records, but does not reserve space.
- The sample has 30 students in 5A and 10 in 5B, each class with 16 lessons across two terms. It includes same-day lessons, stable and varying levels, different rates of change, lower and equal self-assessments, partial work, makeup, multilingual notes, sparse matches, a missing dimension and a student without history. The original Animals records for Emily are copied intact from the starter fixture before generating the other fictional records.

## Reproduction

Run the M4 browser tests and inspect analytics_readonly_results, saved_source_results, demo_isolation_results and cross_workspace_results in verification. The scenarios include failed writes, pending values, read-only tabs, retries, sample edits and reloads, a sample quota failure, two round trips and byte comparisons. The production history probe changes a saved level in another tab before returning. Local storage still depends on browser retention. There is no cloud backup or multi-user database.
