# Review: LIBRARY-BROWSER-MODULE-1120 (N27, STRONG)

Head: `codex/library-ux-1119` `a620b73338eefbda2ccbe45eba7d68e281a85efc` (descendant of `6f8cd49`; also carries N16/N17 GO heads `c9b5abb`, `8d20e27`)
Base: `efe086f446f28fc94db6c1395055478d3f005953`. Reviewer: Lane-S, worktree `_review-B`, offline only.

## Scope (against Lane-C review `...-review-C.en.md`, B1)

| Item | Evidence | Result |
|---|---|---|
| B1a. Wire the helper into the real monitor dispatch | `app/monitor.mjs:12` import, `:1125` `if (serveDashboardBrowserModule(req, res, here)) return;` after `audioGallery.handle` (`:1124`) and before `handleHubRoute`; `here` is the app dir (`:33`) | Closed |
| B1b. Test through dispatch: allowed GET, unlisted path, method rejection | `app/lib/dashboard-browser-modules.test.mjs:20-27` pins import, callsite and order in `monitor.mjs` source; helper tests `:29-70` cover GET, POST/HEAD 405, unlisted/nearby/traversal/encoded paths. No test sends a request to the real dispatcher (source-text pin plus helper tests); acceptable because `monitor.mjs` starts a server on import. | Closed (non-blocking note) |
| B1c. Evidence distinguishes candidate worktree from live primary and does not overstate | `docs/.../evidence/LIBRARY-BROWSER-MODULE-1120.en.md` is unchanged since `6f8cd49`: still says the candidate "does not ... modify `app/monitor.mjs`" (false now: the head modifies it) and describes "current `app/monitor.mjs`" registration by read-only inspection without saying candidate vs primary | **Open: B1** |
| Existing allowlist stays exact | `dashboard-browser-modules.mjs:5-12` unchanged, no prefix | Present |

## Tests (own worktree, head checked out, `git rev-parse HEAD` = a620b73)

- Focused (`dashboard-browser-modules`, `library-presentation`, `library-professions-stub`): 11/11.
- Whole app suite: 916 tests, 882 pass, 34 fail, 0 skip. Control at `8d20e27` (the GO head under this one): 915 tests, 34 fail. Failing names identical (`comm` empty) = 0 net-new; +1 test is the new dispatch pin.
- Mutations: (1) delete the monitor callsite → pin test fails; (2) move the callsite after `handleHubRoute` → pin test fails. Both caught. Reverted, worktree clean.

## Blocker

**B1 — evidence still contradicts the head.** Update `evidence/LIBRARY-BROWSER-MODULE-1120.en.md` (docs only): state that this head wires the helper at `monitor.mjs:1125` (candidate worktree only; the live primary is not changed and still has an unused import), that the pin test is a source-text check and not a real request, and drop "does not modify `app/monitor.mjs`". Optionally replace the `WIP` commit subject. No code change is needed. Short-form re-review after that is: evidence diff plus `git range-diff`.

## Boundary

Not accepted here: asset serving, UI mounting, catalog admission, N10, live apply.

VERDICT: NO-GO
