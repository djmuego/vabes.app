# Review: LIBRARY-BROWSER-MODULE-1120

Head: `codex/library-ux-1119` `6f8cd49686806d45003d1ac312fc04060c15556c`
Base: `efe086f446f28fc94db6c1395055478d3f005953`
Reviewer: Lane-C

## Scope check

| Item | Evidence | Result |
|---|---|---|
| 1. Add an exact allowlist entry for `/lib/library-presentation.mjs`. | `app/lib/dashboard-browser-modules.mjs:11` maps only that URL to `lib/library-presentation.mjs`; the handler keeps its exact-map, GET-only, no-store behavior (`:14-27`). | Present. |
| 2. Exercise the module response and reject unsupported methods and paths. | `app/lib/dashboard-browser-modules.test.mjs:36-59` checks actual file bytes, query handling, content type, no-store, POST/HEAD, encoded, nearby and traversal paths. | Present at helper level. |
| 3. Prove the candidate route is reachable through the product request dispatcher. | The candidate `app/monitor.mjs` has no import or call of `serveDashboardBrowserModule`. The live primary has only an import at `app/monitor.mjs:44`, with no callsite. The tests invoke the helper directly. | Missing. |
| 4. Check the reported image fallback. | `app/lib/dashboard-browser-modules.test.mjs:62-85` checks three WebP signatures and gets fixture 404s through the selected helper chain. | Present for that fixture chain; not a production-dispatch test. |

## Blockers

**B1 — the route is not wired into the product dispatcher, and the evidence overstates its availability.** At the reviewed head, no monitor request path calls this helper; the live primary's line 44 import is unused. The focused tests call `serveDashboardBrowserModule` directly, so they pass while a real `/lib/library-presentation.mjs` request remains undispatched. The evidence says the handler is registered, which the source does not support. Have the owner of the shared monitor file claim and wire the helper into the real request dispatch; add an offline test through that dispatch for the allowed GET, an unlisted path and method rejection. Update the evidence to distinguish the candidate worktree from the live primary. If this is intentionally preparatory only, label it as such and do not report the browser route as served.

## Tests

- Focused `dashboard-browser-modules`, `library-presentation`, and `library-professions-stub` tests: 10/10 pass.
- Exact base control suite (`efe086f`): 891 tests, 859 pass, 32 fail, 0 skipped.
- Reviewed head (`6f8cd49`): 896 tests, 864 pass, 32 fail, 0 skipped.
- The 32 failing test names are identical on base and head; 0 net-new failures. Logs and the base control names are in `.worktrees/_review-C/.tmp/audit/`.
- Review worktree is clean at the reviewed head. The machine slot was released.

## Integration boundary

The adapter module exists in the candidate base and the allowlist remains exact. This review does not accept monitor dispatch, asset serving, UI mounting, catalog admission or N10 acceptance.

VERDICT: NO-GO
