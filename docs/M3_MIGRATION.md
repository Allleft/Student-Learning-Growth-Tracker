# V1, V2 and V3 migration to V4

A valid V4 document wins. Without V4, the reader prefers `stacker.data.v3` and falls back to `stacker.demo.v1`. A malformed or future source blocks editing. A read-only tab can preview the conversion without committing it.

1. Parse JSON and reject duplicate keys. Validate the catalog, assessment keys and values. V1 and V2 use the historical catalog and normalize missing fields. V3 copies the complete validated catalog and all assessment fields, including archived rows and nulls.
2. Initialize attendance to an empty object. No absence is inferred. No fixture is added to a migrated dataset.
3. Under the existing exclusive editor lock, copy the original string to `stacker.backup.pre-v4`. Verify the backup and unchanged source. A different existing backup is protected.
4. Write V4 separately, verify the raw write and reload the business payload. A failed initialization removes the tentative V4 value. The original source remains in place. Repeat opens use V4.

Close old clients before migrating. Their independent keys protect V4 from old writes, but later old-client changes will not merge. Leave enough quota for both the original and the backup. If migration fails, preserve the browser profile and keys, free space and retry loading. Inspect any recovery copy only in a separate isolated profile. Reset is destructive.

The test inputs and outputs under the evidence package's migration directory are fictional. V1 and V2 each include 60 keyed records. V3 includes a new student and cross-term lesson, archives, partial and complete records, multilingual fields, exact counts and metadata. Deep equality covers every V3 business field.
