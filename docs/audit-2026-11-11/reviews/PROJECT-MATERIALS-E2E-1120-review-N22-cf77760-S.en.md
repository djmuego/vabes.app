# N22 PROJECT-MATERIALS-E2E-1120 — review (Lane-S)

Head `cf7776066bfd362c55a6acae8015fc97b61518b7` (codex/materials-e2e-1120), base `8d20e2751a22939167f61b75de92b80363856d49` (N17 GO). Reviewed in `.worktrees/_review-B`, HEAD checked with `git rev-parse` before every run. Diff: 2 new files (`tools/project-materials-e2e-1120.mjs`, `plans/project-materials-e2e-1120.en.md`), no product file touched.

| Scope item | Where | Result |
|---|---|---|
| Isolated fixture, no product code changed | diff stat: tools/ + plans/ only | OK |
| Guard pinned by SHA-256 `098be434…` and enforced | e2e.mjs:17 | OK; primary guard file hash equals it |
| Viewer hash reported, not enforced (as the plan says) | e2e.mjs:~60 (last line), plan para 3 | OK; the viewer checkout (`286268be`) hash equals `93692c7e…` |
| Nonowner never sees owner items; owner handle refused for nonowner | e2e.mjs `catalogue`/`openHandle` asserts | OK (source omits them server-side) |
| Foreign handle and missing handle give 404 | e2e.mjs asserts | OK |
| Open through the real `handleChatFiles`, Back keeps project/category/query | browser block | OK at 1440 and 820 |
| File removed after listing → "unavailable doc", then empty state | browser block | OK |
| Unavailable source distinct from empty | `unavailable` flag | OK |
| No external requests, no page errors, no horizontal overflow, 3 WebP decode | route abort + asserts | OK |
| Temp cleanup guarded by absolute parent+prefix check | finally block | OK |
| Handoff honesty: client actor/project are not auth; no opaque-handle endpoint; monitor route not wired | plan paras 1–5 | OK, stated plainly |

## Tests (own worktree, Node 24, head cf77760)
- Fixture `node tools/project-materials-e2e-1120.mjs`: exit 0, "PASS 5 end-to-end fixture groups"; loopback only, headless Edge, no network.
- Focused `source`+`catalog`+`library-art-static` tests: 19/19.
- Whole app suite in `app\` in the machine slot: 915 tests, 883 pass, 32 fail, 0 skipped. The 32 names are a strict subset of the 34 failing names of the base (N17 control, 915 tests/34 fail; the two missing are the timing-dependent flight-sound tests). Zero net-new.

## Mutations (reverted, `git status` clean)
- M3 every actor forced to `owner`: caught (deepEqual assertion).
- M1 drop `ref.projectId!==project` in `openHandle`: NOT caught.
- M2 `includeOwner:true` always: NOT caught.

## Non-blocking notes
1. M1/M2 survive because the checks are redundant in this fixture: references come from the same-project snapshot, and a nonowner snapshot never contains owner items. Both are defense in depth; the production slice must pin them with a fake that returns a foreign-project reference and an owner item to a nonowner.
2. Default paths assume the `.worktrees/` layout (`../../app/lib/...` resolves to the live primary folder, read-only, hash pinned; viewer as a sibling worktree). Elsewhere the env vars are needed. The Edge path is hardcoded unless `LIBRARY_BROWSER` is set.
3. The viewer hash is not enforced; a changed viewer would still run. Acceptable as stated in the handoff.
4. Scope reminder from the handoff: this proves nothing about the real page, real auth, project-to-root binding or the monitor route.

Deferred to the owner / integration: UI composition with real viewer Back/focus/refresh, server-side auth and root binding, explicit route for `project-materials-catalog.mjs`, SVG icon decision.

VERDICT: GO at cf7776066bfd362c55a6acae8015fc97b61518b7
