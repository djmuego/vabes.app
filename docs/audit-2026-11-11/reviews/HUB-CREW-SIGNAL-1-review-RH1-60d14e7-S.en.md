# HUB-CREW-SIGNAL-1 — review RH1 (Lane-S) at 60d14e79128624443963d91dee26d2e17116d0fc, base 5f97c9c01271607285f67fd26a45d0251ef41116

Worktree `_review-B`, HEAD checked with `git rev-parse` = the head under review. Node 24.20.0.

## Scope table (ruling 18)

| Scope item | Where | Result |
|---|---|---|
| 1 neutral default dot, green in iteration, orange alarm, no red | `hub/source/src/components/ground-crew.css:88-101` (`#3a4046` / `#7b858d`, no glow); green rule `:98-102` unchanged; alarm rule `:153` unchanged | OK; `#392120` and `#a65e55` appear 0 times in the css and 0 times in `hub/index.html` |
| 2 dot title | `components/GroundCrew.tsx:766-768` «… · свободен: не в итерации» | OK, text exact |
| 3 hub card line | `components/nodes/HubNode.tsx:13,56`; logic `adapter/statusAdapter.ts` `hubNoIterationHint` (0 and >0 shows; else null); css `styles/app.css` `.gx-hub__idle-hint` | code OK; NOT pinned by a test (see blocker 1) |
| 4 `pause` -> idle, two `STATUS_MEANING` texts | `statusAdapter.ts` `laneStatus` and `STATUS_MEANING` | OK; mutation `pause -> working` is caught |
| 5 legend line | `components/Legend.tsx:37` + `app.css` `.gx-legend__crew-signal` | OK, text exact |
| 6 build | bundle rebuilt in my worktree from the head sources: SHA-256 `1b92fd38…ebc61` identical to the committed `hub/index.html` | OK (byte-identical, stronger than required) |

Other points of the queue row: no file under `app\` changed (`git diff --stat 5f97c9c HEAD -- app` empty); the commit has one commit, no junction, no event file; changes outside the listed files: `hub/source/src/styles/app.css` (two small rules for the new lines) — acceptable, inside `hub\`.

## Tests run in my worktree at the head
- `hub\source`: `verify-with-receipt.mjs test` 140 pass / 0 fail; `build` exit 0, bundle byte-equal (above).
- Whole app suite inside `app\` (machine slot vabes-s): 1572 tests, 1568 pass, 0 fail, 4 skip = control (empty list), 0 net-new.

## Mutations (reverted)
1. `hubNoIterationHint`: `w === 0` -> `w === 1` in the real `statusAdapter.ts`: **both new test files still pass (3/3)**. Not caught.
2. `laneStatus` `pause` -> `make('working', …)`: caught (1 fail).
3. Delete the `{noIterationHint ? <p …/> : null}` line from `HubNode.tsx`: **tests still pass (3/3)**. Not caught.

## Blockers
1. **The hub-card test does not test the code.** `lane-status.test.mjs` defines its own copy of `hubNoIterationHint` and asserts the copy (0/18, 1/17, 0/0), plus a regex that the word `export function hubNoIterationHint` exists. The task requires the line "shown for 0 and 18, absent for 1 and 17, absent for 0 and 0" as a test of the real behaviour; mutation 1 and 3 show the real function and its use in `HubNode.tsx` are unpinned. Fix: either move `hubNoIterationHint` and the text into a dependency-free module (for example `src/adapter/hubHint.ts` with no imports) and import it in the test (Node 24 strips types), or read the function body from `statusAdapter.ts` and run it; and add a regex that `HubNode.tsx` renders `noIterationHint` inside `gx-hub__idle-hint`. Rebuild the bundle after the move (it must stay built from the sources; hash equality as above).

## Non-blocking
- `laneStatus` tests are regexes over the source text, not calls (the task asks for `laneStatus` per state with key, label and reason). Mutation 2 is caught, but `memhold`, `stuck`, `cap` and the unknown-state results are not asserted. Closing blocker 1 by importing real code would let the same test call `laneStatus`.

VERDICT: NO-GO at 60d14e79128624443963d91dee26d2e17116d0fc — blocker 1 (hub-card behaviour tested against a copy; two mutations survive). Everything else of the task checks out; the rework is test-and-module-move only.
