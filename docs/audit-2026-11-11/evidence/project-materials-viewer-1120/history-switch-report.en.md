# PROJECT-MATERIALS-VIEWER-HISTORY-1120 — owned history cleanup

2026-11-20. Fix in the isolated viewer checkout, starting from `9667fdb41c569973574ac83e470634b50eebc989`. The composition gap was reported by the read-only catalogue adapter candidate `7dcd370aff4a40b8697dfd819bbdef384eb42123`.

## Change and contract

Previously `destroy()` closed a document and aborted its request but left `history.state.vabesMaterialsViewer` in the current same-URL entry. Selecting another project could therefore carry an old document marker into that project's history. The viewer now adds its marker alongside existing history fields on open. On destroy it removes the marker with `replaceState` **only if the current entry still carries this viewer instance's token**, preserving other current fields and URL. It does not call `history.back()` during a project switch. If another owner has replaced the marker, the old viewer does not touch it. An already destroyed viewer cannot reopen.

Ordinary document Back still uses the browser history entry and restores the exact captured Materials project, category, query, scroll and focus. The one-open-document rule remains. The project router owns project changes and must call the adapter's `selectProject` or `destroy` on unmount. A server-authorized, project-bound handle lookup remains required for real preview access.

## Reproduction and verification

From `D:/project/vabes.app/.worktrees/codex-project-materials-viewer-1120`:

```powershell
node --check app/project-materials-viewer-ui.js
node docs/audit-2026-11-11/evidence/project-materials-viewer-1120/history-switch-fixture.cjs ../codex-materials-e2e-1120
node docs/audit-2026-11-11/evidence/project-materials-viewer-1120/browser-fixture.cjs
```

The new offline headless Edge fixture loads the **actual viewer client and actual adapter** from the separate `codex/materials-e2e-1120` checkout. It uses synthetic, versioned opaque handles and mock catalogue/preview callbacks. No live server, project file, provider, cycle or external URL is accessed. The generated evidence is `.tmp/project-materials-viewer-1120/history-switch/result.json` and `beta-after-switch.png`. The fixture records SHA-256 hashes of the loaded viewer, adapter and projection, plus every scoped lookup/preview request.

**6/6 new browser checks passed:**

1. Existing router fields remain in `history.state` when alpha opens; a second open is refused.
2. Updating the route to beta while alpha's preview is pending destroys alpha's viewer, clears only its marker, retains the beta route and unrelated fields, and ignores the delayed alpha response.
3. Back to the old history entry and Forward to beta leave both viewers closed and perform new project-scoped catalogue lookups (alpha count 2, beta count 2 at that point).
4. Opening beta's newly issued handle and pressing the viewer Back returns to beta with its exact category, query and focused row.
5. Switching back to alpha performs another lookup, uses its new handle, and browser Back restores alpha's exact filter and focus.
6. If a different marker owner takes the current entry before the old viewer is destroyed, the old viewer leaves that marker and unrelated fields intact.

The existing standalone viewer browser fixture remains **7/7**, including Markdown/TXT, missing/foreign handles, Back, Escape and inert text. The adapter, source, catalogue and art focused suite remains **23/23** in the adapter checkout. Both new files and the viewer pass `git diff --check` and Node syntax checks. No popup, external request or browser page error was observed.

The adapter's original `tools/project-materials-view-fixture-1120.mjs` is intentionally red against this fix: its final assertion expects the previously documented marker leak (`historyMarker === true`), and now observes `false`. Its owner should change that assertion to require absence of the stale marker and rerun the composition fixture. This checkout does not edit that separately owned test. The real project router, shared `app/index.html`, monitor, catalog/source, server route and running app remain unchanged; composed-page integration and independent review are still required.
