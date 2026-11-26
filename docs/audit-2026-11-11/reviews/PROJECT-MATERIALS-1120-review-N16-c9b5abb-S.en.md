# PROJECT-MATERIALS-1120 (N16) — review at c9b5abb (Lane-S, standard form)

Head `c9b5abbee938f41f7bda92b07f81563e412a39fe`, base `6f8cd49686806d45003d1ac312fc04060c15556c`, author Codex. Reviewed in `.worktrees\_review-B`, HEAD verified before every run. Diff: 5 new files, 190 insertions, nothing existing touched.

| Scope item | Where | Result |
|---|---|---|
| Three exact art routes, GET/HEAD, webp, nosniff, no-store, length | `app/lib/library-art-static.mjs:6-29` | OK; test 1 and loopback test compare bytes to the files |
| Unknown name 404, encoded/traversal 400, wrong method 405, missing file 404, unrelated path declined (false) | `library-art-static.mjs:13-17` | OK; test 2, 3; `category-icons.svg` is 404 as the plan says |
| No general static access | whitelist `FILES` map | OK |
| Six legacy ids map to six categories, prototype keys refused | `project-materials-catalog.mjs:10,12` (`Object.hasOwn`) | OK; test covers `toString` |
| Project binding, duplicate ids, malformed item fail closed | `project-materials-catalog.mjs:17-24` | OK |
| Owner-only hidden by default, needs server flag AND explicit selection; `owner-prompts` always owner-only; not leaked into empty vs no-results | `project-materials-catalog.mjs:27-28,34` | OK |
| Only opaque `{kind,id}` handle, no path/url, no open on missing/unavailable | `project-materials-catalog.mjs:29-30` | OK |
| Source-only; no shared page, monitor, runtime touched | diff stat | OK |

Mutation checks (reverted, tree clean): drop snapshot/project mismatch check → 1 test fails; drop owner filter → fails; drop `owner-prompts` hard category → fails; drop duplicate-id check → fails; drop `%` refusal → fails; drop method check → fails. Drop the extra `isSymbolicLink()` guard → no failure: redundant (`lstat().isFile()` is already false for a symlink), not a defect.

Tests (own worktree, Node 24):
- New files: `node --test lib/project-materials-catalog.test.mjs lib/library-art-static.test.mjs` → 10 tests, 10 pass.
- Whole app suite at head: 906 tests, 872 pass, 34 fail, 0 skipped. Same suite at the base `6f8cd49…`: 896 tests, 862 pass, 34 fail. The two lists of failing names are identical: **0 net-new vs the base control list** (the 34 are existing owl/home/batch-controls/hub tests in files this diff does not touch; the +10 tests are the new ones). Files: `.tmp\audit\n16-full.tap`, `n16-base.tap`.

Notes (not blockers):
- Parent-directory symlink of `app/assets/library-ux-1119` is not checked; the name set is fixed so it is not reachable from a request.
- The projection is not an authorization boundary; `ownerAuthorized` must come from the server. The plan states this; the integrating owner must keep it.
- Handler is not wired into the monitor; that stays a separate claim.

Deferred to the owner / integrator: wiring `serveLibraryArt` into the HTTP dispatch, a scoped server source for the snapshot, real asset packaging.

VERDICT: GO — PROJECT-MATERIALS-1120 c9b5abbee938f41f7bda92b07f81563e412a39fe (Lane-S, N16)
