# MODULE-ASSIGN-SUITABILITY-1120 — manual independent review

- Head: `798cac91c0076947a7666e001dbaeede427553b2` (`fable/MODULE-ASSIGN-PREVIEW-1120`). The follow-up range is `1dfea26..798cac9` (5d5c3d0, 62851b4, 798cac9); base `5f97c9c01271607285f67fd26a45d0251ef41116`.
- Author: Claude Code Chat 3. Reviewer: Chat 2, a separate Claude Code session assigned by the owner. The reviewer wrote none of this code.
- This is a manual-session review, not a queue VERDICT. Claim: BOARD 18:27:28.
- Requirement: ARCHITECT DECISION 15:36. The owner asked this review to check:
  - role and module fit;
  - missing metadata;
  - occupied scopes;
  - stopped cycles offered only as drafts;
  - that the preview writes nothing.
- Review worktree: `.worktrees/fable-review-MAP-1120`, detached at the head and clean. Mutations ran on scratch copies outside it.

## Scope against code

| Requirement | Where | Result |
|---|---|---|
| Explicit capability (implementation, review, architecture). Free-text role, lane and vendor are never read. | `app/lib/module-assignment-preview.mjs:38`, `:108-129`, `:144-170` | PASS on the record path. **FAIL on the adapter path, see B1.** |
| Project-wide or module-bound scope must cover the module | `:117-125` | PASS. Bound ids are compared as trimmed text. A cycle bound to other modules gets `module-scope-mismatch`. |
| Missing or unreadable declaration means suitability unknown: listed, never offered | `:126-127`, `:390-396` | PASS when the cycle record is passed directly: inherited, sparse, wrong type, unknown token and role text all read as unknown. FAIL through `assignmentCycleFromLane`, see B1. |
| Known mismatch reads as unsuitable and is never offered | `:115`, `:122`, `:390` | PASS |
| Occupied scopes: file claims, active assignments, directory containment, already assigned slice or cycle, unreadable holders fail closed | `:202-246`, `:256-272`, `:306-311`, `:378-379` | PASS. Unchanged from the reviewed 1dfea26. The stopped-cycle path also honours `executor-already-assigned`. |
| Unconfirmed slice scope (no exact own files, no own dependency list) is never proposed; an id-only module is unavailable | `:297-303`, `:315`, `:322-324` | PASS. 9C-PROVIDER-SMOKE stays unavailable. |
| A deliberately stopped, otherwise eligible cycle is draft-only and never eligible for a start | `:383-392`, adapter `:153-155` | PASS. These are not drafts and stay `unavailable`: power `down`, HOLD, AUTO-STOP (orange alert), a contradicting status, an assigned cycle, a scope blocker. |
| Busy, held and limited reasons are kept and named | `:86-102` | PASS. Causes: `busy`, `hold`, `limited`, `attention`, `stopping`, `down`, `stopped`, `not-running`, `not-available`, `unknown`. |
| Preview writes nothing and leaves cycle state unchanged | module imports only `node:crypto` and the validator; test `:251-258`, `:555-563` | PASS, proven at runtime (below). |
| Validator untouched | `git diff 1dfea26 798cac9 -- app/lib/module-assignment-eligibility.mjs` is empty | PASS |

## Blocker

**B1. `assignmentCycleFromLane` turns an inherited or polluted declaration into "suitable".**

The defect:
- At `:146` and `:167-168` the adapter reads `declaration.capabilities` and `declaration.moduleScope` with ordinary property access.
- It then copies them onto the cycle record as own properties.
- The `own()` guard in `cycleSuitability` (`:53-55`, `:111`, `:117`) therefore never sees that the value was inherited.
- The module's own contract says the opposite: "an inherited value never counts as declared" (`:52`), and the record-path test `:139-141` asserts it.
- The handoff names the adapter as the integration path: "pass them through `assignmentCycleFromLane(row, declaration)`".

Reviewer probe at the head (`suitability-probe.mjs`, read-only):

| Case | Path | Result |
|---|---|---|
| A. Declaration `Object.create({capabilities:['implementation'], moduleScope:{kind:'project'}})` | adapter | `suitable/free`, offered as eligible |
| B. The same declaration on the cycle record | direct | `unknown/free`, not offered (correct) |
| C. `Object.prototype.capabilities` and `.moduleScope` polluted, lane row with no declaration | adapter | `suitable/free`, offered. Every undeclared lane becomes suitable. |
| D. Plain own declaration | adapter | `suitable/free` (positive control) |

So missing metadata fails open on the integration path, which is exactly what the architect decision forbids ("do not offer it as suitable"). Exposure today:
- Case A needs a caller that builds declarations on a prototype.
- Case C needs a prototype pollution elsewhere.
- Nothing is wired yet.

The fix is two lines, and the contract is explicit, so this is a NO-GO with a concrete fix.

Fix:
- In `assignmentCycleFromLane`, read the declaration with the existing `own()` helper:
  - `const capabilities = own(declaration, 'capabilities');`
  - `const moduleScope = own(declaration, 'moduleScope');`
  - set each on the cycle only when it is not `undefined`.
- Add one test for each path, both expecting `suitability: 'unknown'` and no offer:
  - an inherited declaration object passed through the adapter;
  - a lane row with no declaration while `Object.prototype` carries both keys (restore them in `finally`).

## Tests run by the reviewer at 798cac9

- Focused tests (`module-assignment-preview`, `module-assignment-eligibility`, `assignment-proposals`): 53 tests, 53 pass.
- Whole app suite inside `app\` on Node 24, in the machine slot (`vabes-fable`): 1613 tests, 1608 pass, 1 fail, 4 skipped.
  - The failure is `probe: Windows LOCALAPPDATA agent.cmd without PATH` in `app/lib/planning-architect-cli.test.mjs:36`. That file is unchanged in this range.
  - The test probes the real installed Cursor Agent on this machine.
  - Run alone it passed 18 of 18, three times in a row. Chat 3 saw the same load-dependent failure on its first run.
  - Against the empty control list `probe-app-2200-fail.txt` this is one failing name. It is environmental and not attributable to this change. The next round's suite must still show it gone or explain it again.
- Reviewer mutations of the new code: 18 mutations, all 18 killed; the restored copy passes 41 of 41. They cover:
  - inherited capabilities on the record;
  - an unknown capability token;
  - the requested capability not checked;
  - the module binding ignored;
  - unknown suitability offered;
  - `down` read as a deliberate stop;
  - a contradicting status still drafting;
  - a noisy stop drafting;
  - a draft also offered for a start;
  - an assigned stopped cycle drafting;
  - the limited cause dropped;
  - dependencies or files left unconfirmed;
  - unconfirmed slices counted as structured;
  - an invalid request capability defaulted;
  - the digest ignoring the capability;
  - role text read as a capability;
  - the hold-power cause dropped.
- Earlier round's occupied-scope mutations rerun at this head: 9 killed. The other 3 do not apply because that code was rewritten; the new set covers them (N5, N9, N11, N16).
- Writes nothing, proven at runtime:
  - The preview and the adapter ran under `node --permission` with read access only to the worktree and the scratch folder.
  - A positive-control write was refused with `ERR_ACCESS_DENIED`; `fs.write`, `child` and `worker` were all `false`.
  - The fixture preview returned `assignable`, a repeat returned an identical result, and the deep-frozen input was unchanged.
  - 24 live lane rows were mapped with no change. No file was created.

## Live data (read-only, `GET /api/status` at 18:30)

- **Before reading this data:** at 18:30 most cycles were `down` after the local power interruption recorded on BOARD at 15:32 (the board was restarted at 15:29). Lane logs continued until about 15:20, long after this reviewer's earlier suite run at 14:02.
- **Without declarations:** no lane has one (`lanes.json` defines none), so every own lane in every project reads `suitability unknown`. No lane is eligible or draft-only. Correct per the decision.
- **With a synthetic declaration (implementation, project) on every live row:**
  - Pulsatoria: lanes 15 and 19 eligible; 14 stuck and 20 at cap stay unavailable with their causes.
  - Red Hub lane 12 (power `off`) is not draft-only, because its orange alert "остановлен защитой" (AUTO-STOP) means attention. Correct.
  - Vabes 1003 (HOLD) stays unavailable.
  - Every `down` lane stays unavailable.

## Non-blocking notes

1. A declaration source per lane still does not exist. Until it does, the live preview offers nothing anywhere, which is the intended "unknown".
2. The author's known open items are accepted as recorded: HOLD written while the process is alive reads as `stopping`; a malformed present dependency list makes the module blocked rather than unavailable; a lower-case HOLD or AUTO-STOP text reads as a clean stop, as `laneStatus()` shows it. The start step stays guarded.
3. The earlier P3 notes from the 1dfea26 review still apply at the route and UI seam: the combined file list is lower-case and canonical; `projectKey` must be the registry's canonical key.

VERDICT: NO-GO (manual-session review, not a queue verdict) for `798cac91c0076947a7666e001dbaeede427553b2`. One blocker, B1, with the concrete fix above. Everything else asked for (role and module fit, missing metadata on the record path, occupied scopes, draft-only stopped cycles, no writes) passes. A rework needs the short-form review: B1, `git range-diff`, and the app suite.

## Round 2 — rework 276df91 (short form)

- Head: `276df91f835dea483c8442341b57a8c9533ea6c9`, one new commit on top of the tested 798cac9. READY: BOARD 18:41:17. Claim: BOARD 22:30:17. Review worktree detached at the head, clean.
- `git range-diff 1dfea26..798cac9 1dfea26..276df91`: commits 1-3 identical (`=`), commit 4 new.
- `git diff 798cac9 276df91`: 2 files, +51/-2. Only `assignmentCycleFromLane` (+6/-2) and its tests (+45) changed. Module imports are unchanged. The validator is untouched across `1dfea26..276df91`.

### B1: closed

- The adapter now reads both fields with `own(declaration, ...)` and sets each only when it is not `undefined` (`app/lib/module-assignment-preview.mjs:167-172`). This is the proposed fix.
- New tests:
  - an inherited declaration, on the row and as the argument: not copied, `suitability-unknown`, never offered;
  - `Object.prototype` polluted with both keys: adapter and record path both unknown. The test checks that the prototype is clean before, restores it in `finally`, and asserts it is clean after.
- Reviewer probe rerun at the head (`suitability-probe.mjs`):

| Case | Path | 798cac9 | 276df91 |
|---|---|---|---|
| A. Inherited declaration (`Object.create`) | adapter | suitable, offered | unknown, not offered |
| B. The same on the cycle record | direct | unknown | unknown |
| C. Polluted `Object.prototype`, no declaration | adapter | suitable, offered | unknown, not offered |
| D. Plain own declaration (positive control) | adapter | suitable | suitable |
| I. `JSON.parse` with a `__proto__` key | adapter | not run | unknown, not offered |

- Mutations of the fix:
  - restoring the 798cac9 adapter (N21) fails 2 tests;
  - reverting either field alone (N19, N20) fails 2 tests each;
  - merging the row and the argument (N22) fails 1 test.

### Tests run by the reviewer at 276df91

- Focused (`module-assignment-preview`, `module-assignment-eligibility`, `assignment-proposals`): 54 tests, 54 pass.
- Whole app suite inside `app\` on Node 24, in the machine slot (`vabes-fable`): 1614 tests, 1610 pass, 0 fail, 4 skipped. Against the empty control list `probe-app-2200-fail.txt` there are 0 failing names. The round-1 environmental failure (`probe: Windows LOCALAPPDATA agent.cmd without PATH`) did not recur.
- Reviewer mutations: 22 mutations, all 22 killed; the restored copy passes 42 of 42. This is the round-1 set of 18 with N17 retargeted to the new lines, plus N19-N22 for the fix.
- Writes nothing, proven at runtime as in round 1:
  - run twice under `node --permission` with read access only to the worktree and the scratch folder;
  - positive-control write refused with `ERR_ACCESS_DENIED`; `fs.write`, `child` and `worker` all `false`;
  - fixture preview `assignable`, the repeat identical, the deep-frozen input unchanged;
  - 24 live lane rows mapped with no change, no file created.

### Live data (read-only, `GET /api/status` at 22:32)

- **Without declarations:** no lane declares anything, so every lane in every project reads `suitability unknown` and nothing is offered. Correct.
- **With a synthetic declaration (implementation, project) on every row:**
  - Pulsatoria: 15 eligible; 14 working (`busy`), 19 and 20 at cap (`limited`).
  - Vabes: 16 and 1002 eligible (idle, on, no alerts); 1003 HOLD unavailable; 17, 18, 1000 and 1001 down with red alerts, unavailable.
  - Red Hub 12 (power `off`, orange AUTO-STOP alert) is unavailable, not a draft.
  - Every `down` lane in Luna, WebMoon and Red Hub stays unavailable.

### Non-blocking note found in round 2

4. P3, both paths, present since 798cac9 (missed in round 1): a holey declaration array reads through the prototype chain.
   - `entries()` (`:57-60`) says holes read as `undefined`, but `Array.from` reads a hole through the prototype.
   - With a holey `capabilities` array (`new Array(1)`) and `Array.prototype[0]` (or `Object.prototype[0]`) set to `'implementation'`, the cycle reads as suitable on the record path and the adapter (probe G, G2). Without pollution the same array reads unknown (H). `moduleIds` goes through the same helper.
   - Not a blocker: it needs two conditions at once — a holey array, which JSON (the expected declaration source) cannot produce, and index pollution of a prototype.
   - Proposed fix, before a declaration source is wired:
     - read only own indexes in `entries()`: `Array.from({ length: value.length }, (_, i) => (Object.hasOwn(value, i) ? value[i] : undefined))`;
     - add one test that sets `Array.prototype[0]` and restores it in `finally`.

VERDICT (round 2): GO (manual-session review, not a queue verdict) for `276df91f835dea483c8442341b57a8c9533ea6c9`.
- B1 is closed with tests that fail on 798cac9.
- Everything asked for passes: role and module fit, missing metadata (record and adapter path), occupied scopes, draft-only stopped cycles, no writes.
- The suite is clean.
- One P3 note (4) is left for the author, optional before a declaration source is wired.
- State: source-ready and offline tested only; not wired, not applied, not owner accepted.
## Round 3 — P3 fix af25c82 (short form)

- Head: `af25c82cced9d1d4695983673ee22492a495f98d`, one new commit on top of the GO 276df91. Handoff: BOARD 22:38:15 (owner approved). READY: 22:42:29, with a CORRECTION at 22:42:48 because the line was split. Claim: BOARD (this round's CLAIM REVIEW line).
- `git range-diff 1dfea26..276df91 1dfea26..af25c82`: commits 1-4 identical (`=`), commit 5 new.
- `git diff 276df91 af25c82`: 2 files, +37/-2. Only `entries()` (`:57-64`) and one new test changed. The validator is untouched across `1dfea26..af25c82`.

### Note 4: closed

- `entries()` now builds the array from own indexes only: `Array.from({ length: value.length }, (_, index) => (Object.hasOwn(value, index) ? value[index] : undefined))`. This is the proposed fix.
- Call sites:
  - `capabilities` (`:115`) and `moduleIds` (`:123`) are now closed against prototype index pollution;
  - `permittedFiles` (`:308`) reads only `.length`, so its behaviour is unchanged.
  - Dense arrays read as before.
- New test:
  - `Array.prototype[0]` and `Object.prototype[0]`, each checked clean before and restored in `finally`;
  - a holey `capabilities` array and a holey `moduleIds` array;
  - record cycle 27 and adapter cycle 28 both read `suitability-unknown` with the exact missing field and are never offered;
  - eligible stays `['11']`, draft-only stays `['18']`.
- Reviewer probe at the head (`edge-probe.mjs`):
  - G (adapter) and G2 (record) were suitable and offered at 276df91; now unknown, not offered;
  - H (holey without pollution) and I (`__proto__` key) stay unknown;
  - the round-1 cases A, B and C stay unknown; D (own declaration) stays suitable.

### Tests run by the reviewer at af25c82

- Focused (`module-assignment-preview`, `module-assignment-eligibility`, `assignment-proposals`): 55 tests, 55 pass.
- Whole app suite inside `app\` on Node 24: 1615 tests, 1611 pass, 0 fail, 4 skipped. Against the empty control list there are 0 failing names.
  - The slot helper reported that the name `vabes-fable` already held `heavy-1.lock`, and on release it freed 0 slots. Another session using the same slot name held it during this run, so the run was not exclusive. The result is clean all the same, and the reviewer did not touch the other holder's lock.
- Reviewer mutations: 25 mutations, all 25 killed; the restored copy passes 43 of 43. That is the round-2 set of 22, plus three for the fix:
  - N23: revert to `Array.from(value)`;
  - N24: index read without the own check;
  - N25: holes filtered out instead of failing.
- Writes nothing: run twice under `node --permission`.
  - The positive-control write was refused with `ERR_ACCESS_DENIED`; `fs.write`, `child` and `worker` were all `false`.
  - The fixture preview returned `assignable`, the repeat was identical, and the deep-frozen input was unchanged.
  - 24 live lane rows (snapshot at 22:46) were mapped with no change. No file was created.
- Live read-only snapshot at 22:46:
  - no lane declares anything, so nothing is offered;
  - with a synthetic declaration, Pulsatoria 14 and 15 and Vabes 16 and 1002 are eligible (all idle, on, no alerts);
  - the busy, cap, HOLD, down and AUTO-STOP lanes stay unavailable with their causes.

VERDICT (round 3): GO (manual-session review, not a queue verdict) for `af25c82cced9d1d4695983673ee22492a495f98d`.
- Note 4 is closed by a test that fails on 276df91.
- B1 stays closed.
- Everything asked for passes: role and module fit, missing metadata on both paths, occupied scopes, draft-only stopped cycles, and no writes.
- The suite is clean.
- No open findings from this reviewer.
- State: source-ready and offline tested only; not wired, not applied, not owner accepted.