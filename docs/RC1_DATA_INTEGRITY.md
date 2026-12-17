# Schema V4 and recovery audit

The active key is stacker.data.v4. V1 and V2 use stacker.demo.v1 and V3 uses stacker.data.v3. The verified source copy is stacker.backup.pre-v4. Selection and workspace use stacker.navigation.v1 and stacker.workspace.v1 in session storage. Sample mode prefixes all these keys with sample. and uses a fresh deterministic seed. Both modes share a single editor lock and an origin storage quota.

The decoder checks IDs, same-class ownership, phase and attendance references, archive metadata, actual-count ranges, text limits, rubric version and duplicate JSON keys. Unknown versions and corrupt or ambiguous input block editing. Initial migration validates source, verifies backup and reads the new V4 payload back. V1/V2 supply nullable levels. V3 retains its catalog and detailed assessment fields. V4 retains attendance. Tests include empty, partial and complete records, archived entities, invalid references, malformed payloads, conflicting backups, quota and readback errors. The migration, recovery and independent calculation results are included in the evidence.

## Mutating actions

- Clear a Stack or the assessment through the existing confirmation. Number and exact-count conflicts require the matching confirmation. Cancellation retains previous choices. The target and generation are checked again.
- Student and lesson edits, archive and restore compare the original catalog context. Archive keeps records. Absence and removal use the corresponding attendance key and preserve academic work.
- Discard is scoped to the identified unavailable draft. Failed saves keep pending work in the editing tab. Stored reports omit it until retry succeeds.
- Confirmed reset now names the intended workspace. It compares the raw active and backup values and pending changes against the confirmation baseline. Only after a successful replacement V4 write does it retire the legacy active keys, including V3. It retains the historical backup. Cleanup failures are surfaced. There is no origin-wide clear.

The previous reset removed the backup and left the V3 source behind. A later missing V4 key could therefore reimport old records. The regression changes the V3 value during confirmation, verifies the stale action is rejected, resets, removes the new V4 key in isolation and verifies the old note cannot be resurrected.

## Storage boundary

http://127.0.0.1:8157, http://127.0.0.1:8158, http://127.0.0.1:8159 and http://localhost:8159 are separate origins. The launcher uses only the third. No data is copied. Browser profiles and devices also separate records. Explicitly clearing site storage can lose them. The migration backup is not a general backup service.

[Independent M4 calculations](M4_STATISTICAL_VALIDATION.md) still yield 3/1/1 across five matches, 6 and 7 eligible phase observations, 10/26 at Level 3 and 27/30 after-class observations. Missing and absent remain distinct. A zero denominator has no percentage.
