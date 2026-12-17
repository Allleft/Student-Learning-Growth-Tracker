# M3-R1 fix summary

## Number decisions

- `src/stores/tracker.ts` returns the existing confirmation ID when a Number selection needs a decision. It separates consumption of the one-use action from cancellation and reports confirmed, cancelled, expired, rejected and save-failed outcomes. The existing record, owner, phase and lock checks still precede the edit.
- A pending edit can carry a level decision ID in memory. A verified storage write publishes the matching success once, including a later successful Retry. A superseding change to Number or actual count removes the previous association. The ID is never added to V4 data. A successful matching retry also clears the old movement warning left by an attempted Save & Next during the failure. The evidence includes the intermediate screenshot that exposed the stale warning.
- `src/components/QuickEntry.vue` remembers the ID, requested level, original batch object, composite assessment key and lock generation. A synchronous result handler accepts only the matching verified decision for that context and the expected Number with an empty count. It then targets Complexity before the next keyboard event. It consumes the result once. Unmounting releases the component's decision and event handlers.
- A count edit originating inside Additional details and a confirmed Number clear do not register a forward move. Cancelling leaves the input position on Number. Editing a different student starts at Independence.

## Queue behavior

`src/stores/workspace.ts` invalidates an open action on batch exit and resets the input position. The existing 300 ms guard now covers repetitions of the same navigation action. Switching actions, starting a batch or editing a Stack permits the next deliberate action. A Save & Next still requires a complete assessment and a successful storage check.

## Scope

The change keeps Schema V4, the original rubric, UI layout, count reconciliation, attendance, assessment storage keys and migration code intact. It adds focused component and browser checks and a Number conflict case to the production history probe. No performance redesign or M4 feature is included.
