# PROJECT-MATERIALS-SOURCE-1120 (N17) — review at 8d20e2751a22939167f61b75de92b80363856d49 (Lane-S)

Base `c9b5abbee938f41f7bda92b07f81563e412a39fe` (N16, GO). Diff: 3 new files only (`app/lib/project-materials-source.mjs`, its test, plan). Worktree `_review-B`, HEAD verified.

| Scope item | Where | Result |
|---|---|---|
| Server-owned scope; mismatched project / unauthorized / bad role / relative root → unavailable | source.mjs:19, tests "unauthorized, mismatched…" | OK; mutation M3 (drop projectId match) caught |
| Single-project guard env, root verified before missing folders count as empty | source.mjs:20,28 | OK; test "missing category folders…" |
| Owner-prompts never listed for non-owner | source.mjs:36 | OK; M1 caught |
| Any non-not-found listing error → whole snapshot unavailable | source.mjs:39-40 | OK; M5 caught (2 fails) |
| Only top-level .md/.txt regular files; hidden/secret names, zip, dirs skipped | source.mjs:44-46 | OK; test "guard excludes hidden…" |
| Opaque ids, no abs root / relative path in snapshot; references map server-only | source.mjs:48-53 | OK; asserted in test 1 |
| Junction escape, truncated/foreign listing fail closed | source.mjs:25, tests | Behaviour OK (see note 1) |
| Viewer handoff / not wired to app | plan | Honest; nothing wired |

Tests: new file 9/9, with catalog test 15/15 (guard pinned by SHA 098be434…, verified equal). Whole app suite in `app\` on Node 24: 915 tests, 881 pass, 34 fail = the same 34 as base (906 tests/34 fail at N16 + the 9 new, all passing) → 0 net-new. Output `.tmp/audit/n17-full.txt` in `_review-B`.

Mutations (reverted): M1 owner skip, M3 scope project, M5 swallow errors — caught. M2 (drop `truncated` check) and M4 (drop foreign `project` check) — **survive**; M6 (drop SAFE_NAME) survives, equivalent because the guard already filters names.

Notes (non-blocking; the code is correct, only the pin is weak):
1. The two "fail closed" fakes return `path:''` for every call, so the second `list(folder)` fails on the `path` mismatch before truncation/foreign-project would matter. Truncation and foreign-project checks are therefore not independently pinned. Fix for the integration slice: make the fake echo the requested `path` and vary only `truncated` / `project`.
2. The scope→root binding is not verifiable here (the plan says so). The independent security review of the integration step must prove registry key↔root binding.
3. Test imports the guard from the primary folder (untracked there); fine for review, it must be tracked before this goes anywhere.

Deferred: wiring, viewer handle, real inventories, owner acceptance.

VERDICT: GO — PROJECT-MATERIALS-SOURCE-1120 (N17) at 8d20e2751a22939167f61b75de92b80363856d49
