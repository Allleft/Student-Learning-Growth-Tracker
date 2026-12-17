# Quick Entry keyboard state review

The active dimension routes the next number key. It is separate from the native DOM focus used by dialog buttons, radio groups and text fields.

| Teacher action                                                              | State after the action                                                                                          |
| --------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Choose a normal level                                                       | Independence → Number → Complexity → wait for Enter or Save & Next                                              |
| Request Number outside the exact count's range                              | Pause at Number and keep the old record until confirmed                                                         |
| Confirm a replacement and persist it                                        | Stay with this student, clear the incompatible count and accept the next digit as Complexity                    |
| Cancel or Escape                                                            | Keep Number, count and Complexity. Stay on Number. Escape closes only the dialog.                               |
| Confirm using Enter                                                         | Tab from the default Cancel button to the confirmation button, then press Enter. The modal consumes that Enter. |
| Type digits while a dialog is open                                          | Background entry ignores them. A digit immediately after a successful decision applies to Complexity.           |
| Clear Number and its count                                                  | Both become null on confirmation. The next digit fills Number.                                                  |
| Change the actual count in Additional details                               | Existing reconciliation applies. This separate decision cannot move the Stack input position.                   |
| Fail a write on confirmation                                                | Hold the new draft and display Not saved. Unsafe input and student advancement are blocked.                     |
| Retry successfully                                                          | Only the original matching session advances to Complexity. A second Retry cannot advance it again.              |
| Navigate away, change owner or phase, lose the lock, or recover an old page | The old action has no authority over the recovered record or a new session.                                     |
| Skip, Previous, Next incomplete or Save & Next twice in quick succession    | Suppress a repeated identical action within 300 ms if no Stack edit intervened.                                 |
| Retry an absence                                                            | Restore the marker only. The teacher controls when to move on.                                                  |

## Exit and recovery

An unapplied exact count prevents exit until it is applied or cancelled in its field. A failed assessment write suppresses the global shortcuts. Back to class overview retains the draft on its original row with a Not saved indicator. The browser regression retries from the overview and checks the original key. A full unload can still discard memory-only changes. Attendance remains independent.

## Boundaries

A deliberate second identical navigation within the guard window may require another press. Real keyboard and pointer events were exercised in isolated Chromium contexts. Safari, Firefox, physical iPads and native input methods were not independently certified. The original 100-student, 40-lesson Stack selection P95 of 169.3 ms remains a known limitation from the [M3 measurements](../M3_PERFORMANCE.md). This revision did not rebenchmark that workload.
