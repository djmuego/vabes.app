# PROJECT-MATERIALS-VIEWER-1120 — scoped file open and Back seam

2026-11-20. Read-only evidence handoff for Project → Materials. The source and catalogue candidates remain owned by the library chat; the horizontal project page, live monitor and file manager were not edited.

## Result

The existing `/api/chat-files?project=<key>&path=<relative>&view=preview` route returns Markdown and plain text as `{kind:'text', text}`. It resolves the selected registered project, checks relative path parts and rejects missing files and paths outside that project. The library candidate supplies an authorized project snapshot with opaque `openId` values and a server-side `references` map. The fixture composes those **without a product write**: on every open it reloads the authorized source for the same project, resolves the opaque handle, and only then asks the existing preview API for that project's relative path.

The `openState`/`backState` functions in the fixture are an **integration contract model**, not the shipped project router. They preserve `{projectId, section:'materials', category, query}` across opening a document, an unavailable document and a refused foreign-project handle. Actual in-app Materials Back behavior remains unimplemented and cannot receive a browser acceptance verdict from this fixture.

## Exact inputs and reproduction

- Fixture branch `codex/project-materials-viewer-1120`, base `5f97c9c01271607285f67fd26a45d0251ef41116`.
- Library source and catalogue candidate `codex/library-ux-1119` at `8d20e2751a22939167f61b75de92b80363856d49`; SHA-256 `project-materials-source.mjs` `3b3e6df33e86a163f026dbabdcab8fc98c45d8eb19421d68a4287068775c29ea`, `project-materials-catalog.mjs` `bd6661386fcf3e79b54e9d419e417829d9d4d07270339e56958e75fc9177ddab`.
- The file API, workspace guard and frontend viewer are read from the baseline checkout. The fixture creates two disposable synthetic project folders under its own ignored `.tmp`, deletes only that verified child path, opens no socket and invokes no live endpoint.

From `D:/project/vabes.app/.worktrees/codex-project-materials-viewer-1120`:

```powershell
node docs/audit-2026-11-11/evidence/project-materials-viewer-1120/fixture.mjs ../codex-library-ux-1119
node --test app/lib/chats-files.test.mjs app/lib/project-workspace-file-guard.test.mjs
```

From `D:/project/vabes.app/.worktrees/codex-library-ux-1119`:

```powershell
node --test app/lib/project-materials-catalog.test.mjs app/lib/project-materials-source.test.mjs
```

Observed: **7/7 seam checks, 4/4 existing file/guard tests, 15/15 library catalogue/source tests**. The seam checks cover scoped listing; filtered Markdown handle; Markdown and TXT preview payloads; deleted file returning 404; another project's handle and relative path returning 404 from the selected project; mismatched server scope returning unavailable; and return context after each open/refusal. The fixture checks response data and the proposed return state, not browser rendering.

## Integration contract for the project UI and route owners

1. Bind the authenticated request to one registered project on the server. Pass only that server-owned scope to `loadProjectMaterials`; never use the global `project=all` workspace for Materials. Pass its `snapshot` to `projectMaterialsView` with the selected category and query. Legacy `knowledge-*` addresses map through `materialsCategoryForLegacyId`.
2. A Materials item exposes only `{kind:'file', id:openId}`. On click, save the selected project, Materials section, category, query and preferably list scroll/focus before opening an in-app document view. On Back or close, restore those values even when the open fails. A foreign handle must show an unavailable/refused state within the original project, never switch project.
3. The open handler must reauthenticate and reauthorize the same project, rebuild or validate the current server-side handle mapping, verify the file still exists under that project's root, then serve the existing preview format. `not-found` is a missing/unavailable document, not an empty catalogue. Client-supplied `project`, `path`, `workspaceRoot`, `ownerAuthorized` or a prior listing cannot authorize an open. Keep owner-only entries server-filtered.
4. The current `VabesChatsFiles` frontend is mounted only in Chats and owns a file tree, upload and download controls. It has no public method to open an opaque Materials handle and its close button returns focus within the file tree, not to a Materials filter. The project UI owner must add a narrow read-only document adapter or a reviewed viewer entry point and a Back control. Reuse the existing text/image preview behavior and failure copy, but do not mount the writable file manager as the Materials document view without restricting its controls.
5. Browser acceptance on the composed project candidate must verify Markdown/TXT rendering, missing-file message, foreign-handle refusal, unchanged project identity, preserved category/query/scroll/focus after Back, refresh and keyboard operation. This evidence does not claim those UI behaviors are shipped.

No `app/index.html`, `app/monitor.mjs`, project navigation, catalog/source candidate, live project files, provider, cycle or runtime state changed. This is a verified seam and a precise UI/route integration blocker, not a release or deployment verdict.
