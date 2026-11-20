# PROJECT-MATERIALS-VIEWER-TABLET-1120 — document, Back and report handoff

2026-11-20. Viewer-only follow-up on `codex/project-materials-viewer-1120`, starting from `0d6927c7230058699096afec652c42f662887831`. The pinned project UI is `48f3fe07b2e9b1a197fa2aa5d9fb2ddc90ce6fa8`, staged HTML SHA-256 `2050d96759c3cbeda06fb1e49c709931a4d39c0d033160430ac3d8bd77ee86ce`. No shared UI, monitor, catalog/source, server route or live app file was changed.

## Scope and result

The only client change is an actionable missing/invalid-file message: “Файл больше недоступен. Вернитесь к материалам и обновите список.” The same in-page Back control remains available. Denied access and other failures also tell the user how to return and retry or choose a different document. The viewer still accepts only an opaque handle and project key, owns its browser-history marker, and never opens a new window.

The new fixture loads the **exact approved tablet HTML** at 768 and 820 px with intercepted status, plan and report data. It follows the actual V2 project tabs and the visible `#projectReportBtn`. A fixture-only Materials panel is injected into that page because this pinned UI does not yet mount the catalogue/viewer. The panel uses the actual `createMaterialsViewAdapter`, `projectMaterialsView` and viewer client. Its reference server callback reauthorizes the registered key/root, reloads the actual `loadProjectMaterials` source and workspace guard for every open, resolves the current opaque handle, then invokes the actual `handleChatFiles` preview. This is an executable **authorized contract reference**, not an installed `/api/materials/open` product route or a real-user authentication test.

At each width, **5/5 viewer checks passed**:

1. Vabes Markdown opens within the same browser page. Document Back preserves the project, the current Materials category/query and the existing plan filter.
2. The real visible project report button then opens the in-app report frame; its Back returns with no further project/module/filter change and no popup.
3. A Katusha opaque descriptor is refused under the Vabes server binding (404), without a raw client path.
4. Deleting the Vabes file after cataloguing makes its previously visible handle stale; opening it shows the actionable missing-file text and Back works.
5. Changing the same project shell to Katusha loads a different opaque handle and opens only Katusha's file. The old Vabes marker is absent after return.

The standalone viewer browser checks remain **7/7**, the history-switch adapter checks **6/6**, and the actual source/file API seam checks **7/7**. Browser page errors and popups were zero. Health probes to `127.0.0.1:7091` were intercepted and aborted. `result.json` plus `tablet-open-768/820.png`, `tablet-missing-768/820.png` and final tablet screenshots are regenerated under this checkout's ignored `.tmp/project-materials-viewer-1120/tablet-shell/`.

## Precise project-navigation blocker

The requested stronger contract, **preserve the selected module from module card through Materials → document → Back → report**, fails before the viewer opens. At both 768 and 820 px the pinned UI starts with `{project:'vabes', module:'mod-vabes', filter:'today'}`. Clicking its actual Materials tab changes this to `{project:'vabes', module:null, filter:'today'}`. The subsequent viewer and report preserve that already-cleared state exactly. The staged page clears `PROJECT_MODULE_ID` when `PROJECT_SUB` is not `module-card` (at the pinned artifact's project navigation assignments around lines 24350 and 26130). This is outside viewer ownership. The fixture records two `contractBlockers` and exits nonzero intentionally, while preserving all ten passing viewer checks in `result.json`.

The project UI owner must decide whether the origin module should remain in route state across Materials, or pass an explicit origin module into the Materials/report return context. The next composed acceptance must assert `mod-vabes` and `today` after document Back and report Back. The library/route owner must separately install and review the server-authorized opaque-handle endpoint; this fixture's reference callback is not that endpoint. The injected panel and screenshots do not claim final Materials layout or actual owner permissions.

## Reproduction

From `D:/project/vabes.app/.worktrees/codex-project-materials-viewer-1120`:

```powershell
node docs/audit-2026-11-11/evidence/project-materials-viewer-1120/tablet-shell-fixture.cjs ../codex-project-interior-1119 ../codex-materials-e2e-1120
node docs/audit-2026-11-11/evidence/project-materials-viewer-1120/browser-fixture.cjs
node docs/audit-2026-11-11/evidence/project-materials-viewer-1120/history-switch-fixture.cjs ../codex-materials-e2e-1120
```

The first command exits nonzero only for the two documented upstream module-context blockers; inspect `result.json` for the per-width passed checks and exact before/after values. It does not start a monitor, contact providers, operate cycles, write real project files or deploy.
