# M1-R1.1 targeted recovery fix

## Scope

Only pending assessment recovery, lock lifecycle safety, regression coverage and delivery documentation changed. The rubric, page layout, schema validation and single-editing-tab model are preserved. M2 is not started.

## Recovery invariants

- A pending map holds each assessment key's first stored baseline and desired value. Repeated failed edits retain that original baseline.
- Recovery, storage events and every retry load a validated latest snapshot, then overlay only pending keys. Unrelated records come from current storage, never the suspended tab's old snapshot.
- A latest record differing from both the baseline and the desired value is a conflict. All assessment writes are blocked, both versions are preserved (local selections versus stored data), and an explicit message explains the block. Retry rechecks; it does not silently choose a winner or rebase a conflict.
- Pending/dirty and error states remain until a successful write, including when another editor has already saved the same desired value. Read failures keep pending records and retain readBlocked protection.
- Confirmed Reset writes the fresh demo first. A failed Reset preserves all existing pending changes. Cancel leaves them untouched.
- The header checks dirty independently, so pending state cannot incorrectly display Saved even if another status flag changes.
- Lock attempts carry a lifecycle epoch. Hidden/disposed pages reject stale grants; restore waits for old requests/held callbacks to finish before requesting again. UI editing permission is cleared immediately on pagehide.

## Conflict policy and limits

This is intentionally a protective block, not a conflict-resolution or collaboration feature. Users can inspect their local selections; stored remote data remains intact. Retry can succeed if storage again matches the original baseline or the pending desired value. There is no automatic winner or per-record conflict-resolution UI. Reset remains an explicitly confirmed, destructive reset of all demo data, not a suggested merge tool.

Pending data is still memory-only when LocalStorage refuses writes. A true non-cached unload, forced close or crash cannot preserve that memory. The application warns before leaving; accepting that warning may abandon pending edits. No durability claim is made for that case. Real BFCache preserves the heap and is separately verified.

## Changed implementation

`src/stores/tracker.ts`: pending ledger, comparison/merge, guarded retry/reset and lock epochs. `src/components/AppHeader.vue`: dirty-aware save status. Existing `load()` validation and persisted schema are unchanged. New unit/browser tests and reproducible verification scripts cover recovery and actual browser transitions.
