# V1 and V2 migration to V3

## Upgrade path

The legacy shared key is `stacker.demo.v1`. V1 includes navigation. V2 separates records and session navigation. A valid existing V3 takes precedence. Viewing legacy data without the editing lock produces only an in-memory conversion.

The holder of the same Web Lock as M1 reads and validates legacy JSON, including duplicate-key checks, phase, identity, classroom membership and level validation. Migration uses the historical catalog IDs, copies only the original three levels and checks every key and level against the original. New text fields are empty and exact counts and timestamps are null. The demo examples are only seeded on new initialization or explicit reset.

Before committing, the editor saves the original raw string to `stacker.backup.pre-v3`, reads it back and checks that the source is unchanged. It writes the validated V3 document to its own key, reads and validates it again and compares the serialized business payload. A failed verification triggers removal of the tentative V3 key. The original legacy key remains intact. Later opens use V3 directly. Old clients cannot overwrite V3, but edits made in an old client after migration are not merged. Close older app versions before continuing.

## Recovery

When backup, quota, validation or write errors occur, the application blocks editing and offers Retry loading. Preserve the browser profile, free storage if required, then retry. Do not choose Reset to recover old data. If a verified backup needs manual recovery, first preserve the current raw keys outside the working profile, then use a separate isolated test profile with the same origin. Restore the verified backup string to the legacy key in that empty profile, open M2 and verify every expected record before adopting the recovered copy. It contains only the data from migration time. There is no in-app backup browser or server copy.

A confirmed demo reset writes new V3 data first. It then clears only the historical Stacker key and backup and resets the current tab selection. Other applications' storage is untouched. Cleanup failures are reported. Tests use fictional legacy inputs and independent browser contexts. No normal user profile was opened for migration testing.
