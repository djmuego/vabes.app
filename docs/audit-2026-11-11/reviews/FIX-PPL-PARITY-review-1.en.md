# FIX-PPL-PARITY — review 1 (Cursor-B, short form ruling 62)

**Verdict:** GO

**Branch:** `cursor/PPL-RECONCILE` @ `9e271598712e67c444b6374f3240713e6ca8fad0`  
**Base:** `91cc145fdf2a290360845334e7167db7e8707281`

## Scope

| Check | Result |
|---|---|
| Parity builds into temp copy only (`index-parity.html`) | done — `project-plan-launch-embed-parity.test.mjs` |
| `app/index.html` hash unchanged before/after test | done — `sha256File` assert |
| `embedProjectPlanLaunch` exported for tests | done — `tools/build-project-plan-launch.mjs` |
| `app/index.html` not in diff | done |
| Assertions parity byte-for-byte | unchanged intent |

## Tests (review worktree @ head)

- `project-plan-launch-embed-parity.test.mjs` 1/1
- Full suite not re-run this review (READY claims x2 default green on branch base 91cc145 fail-name set; ruling 62 short form: test-only parity isolation fix)

## Notes

- Matches PPL-NAV-1 rework pattern (`ffd5280`): no worktree `index.html` mutation during parallel suite.
- Generator gains `embedProjectPlanLaunch` export; default CLI path unchanged.