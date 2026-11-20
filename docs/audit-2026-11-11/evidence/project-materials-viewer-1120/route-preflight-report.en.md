# PROJECT-MATERIALS-ROUTE-PREFLIGHT-1120 — opaque document read contract

2026-11-20. Evidence-only candidate on `codex/project-materials-viewer-1120`, based on viewer handoff `d28de362e29688efcea5cd7ecd74e541f0bf39ad`. This is a focused acceptance preflight and wiring contract for the separately owned project-bound read route. It does **not** install a handler in the monitor or authorize a real user.

## Request and response contract

Proposed endpoint: `GET /api/project-materials/open?project=<registered-key>&id=<opaque-openId>`. The browser sends the existing local token; it does not send a root, relative/absolute path, role, owner flag or serialized `references` map. Query parameters are exactly one `project` and one `id`. The server obtains the authenticated actor and current project registry itself, verifies the actor's project membership, expiry and owner/project role, and binds the exact registered key to its server-owned absolute root. `project=all`, a foreign key, malformed handle and write methods are refused.

For every open, the server calls the current `loadProjectMaterials` with that trusted scope and the existing `listMcpWorkspaceFiles` guard. It resolves the handle only in the newly authorized `references` map for the same project. A deterministic `doc:<sha256>` handle is an identifier, not a capability or a time-limited token. Session expiry and removed/moved files must be checked on the request, not inferred from the handle. The route passes the resolved **server-only** relative path to the existing guarded `handleChatFiles` preview behavior and returns the same `{ok,kind,text|mime,base64,size}` payload; no path is returned to the client. All responses use `no-store` and `nosniff`.

Reference status mapping in the fixture:

| Condition | Status / error |
| --- | --- |
| Authorized current Markdown or TXT | `200`, existing preview payload |
| Foreign actor/project, expired session, wrong token or Origin | `403 forbidden` |
| Invalid/extra query or raw `path` parameter | `400 invalid-request` |
| Malformed `openId` | `400 invalid-handle` |
| Foreign handle inside an allowed project, owner-only handle for a nonowner, deleted/moved file | `404 not-found` |
| Registered workspace source unavailable | `503 source-unavailable` |
| Any method other than GET | `405 method-not-allowed` |

This mapping is a review proposal; the production route owner must reconcile it with the monitor's existing authentication and error conventions. The current `app/monitor.mjs` dispatches `/api/chat-files` around line 1546. A new explicit route should be added in that owner scope after authentication and before fallback, with its own focused tests. The catalogue/source, file guard and viewer assets must be packaged at exact reviewed versions; no wildcard static file serving is needed. The UI owner wires `fetchPreview({projectId,openId,signal})` to this endpoint and retains the current project's Materials context. The server must never trust a client-supplied role, root or handle as authority, and must recheck owner-only access on every open.

## Offline acceptance evidence

From `D:/project/vabes.app/.worktrees/codex-project-materials-viewer-1120`:

```powershell
node docs/audit-2026-11-11/evidence/project-materials-viewer-1120/route-preflight.mjs ../codex-library-ux-1119
```

**22/22 checks passed** using two disposable registered project roots, actual `loadProjectMaterials`, actual workspace guard and actual `handleChatFiles` preview. They cover Markdown and TXT payloads, cross-project handles and actor membership, expired session, owner-only document, malformed/duplicate/extra query, `project=all`, rejected PUT, wrong token/Origin, unavailable registered root, and a file deleted after handle resolution but before the guarded read. The final four checks load the actual viewer client in headless Edge with the reference route behind intercepted same-origin requests: authorized open, stale and foreign 404s, expired-session 403, actionable Russian error copy and same-page Back preserving project/category/query. No raw path appears in a browser request; page errors, popups and external requests are zero.

The captured check list, browser requests and exact viewer SHA-256 are in `.tmp/project-materials-viewer-1120/route-preflight/result.json`; the fixture creates and removes only its verified disposable roots. It opens no listening socket, contacts no running monitor and changes no real project file.

## Remaining installation dependencies

The route's actor object in this fixture is injected trusted test state. Production authentication, key-to-root registry binding, session expiry, role policy and packaging are **not** proven by it. The product route is still absent. The catalogue UI and viewer script are still not mounted in the shared page; the approved tablet UI currently drops `PROJECT_MODULE_ID` when entering Materials, as shown by the separate `tablet-shell-report.en.md`. The route, UI and navigation owners need separate exact claims, integration review and composed browser acceptance before calling the Materials workflow complete. No monitor, shared page, catalog/source, live data, provider, cycle, merge or deployment action occurred here.
