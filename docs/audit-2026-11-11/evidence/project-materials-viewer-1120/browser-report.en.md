# PROJECT-MATERIALS-VIEWER-CLIENT-1120 — offline browser handoff

2026-11-20. Standalone client controller on `codex/project-materials-viewer-1120`, based on the verified read-only seam `223a9ff134ee968d011ab18c2f39a51882fa0d6f`. This is a reviewable UI component and an offline browser fixture, not a change to the installed project page.

## Candidate and observed behavior

`app/project-materials-viewer-ui.js` exports `globalThis.VabesProjectMaterialsViewer.mount`. It renders a read-only document region in the **same page**, with a title, status and Back button. It accepts only an opaque catalogue item `{title, open:{kind:'file',id}}` and the selected project key. It never accepts or builds a raw workspace path, opens a new window, downloads, uploads or interprets document text as HTML. Text is placed in `pre.textContent`; image data is limited to known MIME types and bounded base64. An unavailable/foreign item remains an error inside the selected project.

The controller captures `{projectId, section:'materials', category, query}` from the owning page, hides the list while open and pushes a same-URL browser history entry. Browser Back, its own Back button and Escape restore that context, the list scroll offset and the prior focus. A pending request is aborted on return and late results are ignored. The `fetchPreview` callback receives only `{projectId,openId,signal}`. It must be wired to a server route that independently reauthorizes the selected project and resolves the current catalogue handle; the client module itself is not an access boundary.

Run from `D:/project/vabes.app/.worktrees/codex-project-materials-viewer-1120`:

```powershell
node docs/audit-2026-11-11/evidence/project-materials-viewer-1120/browser-fixture.cjs
node docs/audit-2026-11-11/evidence/project-materials-viewer-1120/fixture.mjs ../codex-library-ux-1119
```

The browser fixture loads the **actual new client module** into a synthetic Vabes-style Materials page in headless Edge. It intercepts all requests; `/api/project-materials/open` is a deterministic mock returning the same preview payload shape as the existing chat-file route. It connects to no live app or project data. Result and two screenshots are regenerated under `.tmp/project-materials-viewer-1120/browser/` (`result.json`, `markdown-open.png`, `back-materials.png`).

**7/7 offline browser checks passed**: Markdown and TXT render in place; browser Back restores project, category, query, scroll and focus; button Back and Escape return; missing and foreign opaque handles show unavailable without project switch; a client item tagged to another project is refused before fetch; markup stays inert; no popup, external request, raw file path or page error. The earlier real-backend composition fixture remains **7/7** for the library source plus existing project-scoped preview API. These are distinct checks: this browser fixture mocks the new handle route, while the backend fixture invokes the real existing file route and workspace guard.

## Exact project UI seam

The staged horizontal project renderer currently routes `files` to Materials and appends `renderProjectMaterialsSoonBlock` at the `navCtx.section === 'materials' && activeSub === 'files'` branch in `app/lib/project-plan-launch.mjs`. The project UI owner can put a list host and a hidden viewer host in that Materials panel, load this standalone script with the other page modules and mount it once per active project view:

```js
const viewer = VabesProjectMaterialsViewer.mount({
  host: materialsViewerHost,
  listHost: materialsListHost,
  captureContext: () => ({ projectId: selectedProject, section: 'materials', category, query }),
  restoreContext: ({ projectId, category, query }) => restoreMaterialsList(projectId, category, query),
  fetchPreview: ({ projectId, openId, signal }) => fetchAuthorizedMaterialsPreview(projectId, openId, signal),
});
// `item` is one row from projectMaterialsView, not a raw path or untrusted snapshot.
void viewer.open({ projectId: selectedProject, item });
```

The `restoreMaterialsList` and `fetchAuthorizedMaterialsPreview` names above are integration placeholders, not existing product APIs. The UI owner must bind them to the selected project state and the server-owned Materials source. The open route owner must validate token/session and project, rebuild or verify the handle against the current authorized `references` map from `loadProjectMaterials`, check the file still exists under the project root and return the existing `{ok,kind,text|mime|base64}` preview shape. `not-found` and `403` remain explicit errors. The current `/api/chat-files` preview route already establishes the filesystem and payload behavior but has no opaque-handle entry point; exposing a client path is not the proposed route.

This component does not claim the current Vabes project page has a functioning Materials viewer. Browser acceptance against the composed page still needs the real route, catalogue data binding, active-project navigation, refresh behavior and owner-only authorization checks. Project navigation, `app/index.html`, `app/monitor.mjs`, library catalog/source and the installed runtime were read-only in this slice.
