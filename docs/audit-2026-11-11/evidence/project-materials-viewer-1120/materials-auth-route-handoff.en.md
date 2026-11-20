# Materials route authorization handoff

**To:** owner of `app/monitor.mjs` and the account/project authorization seam. **Candidate:** `createProjectMaterialsOpenRoute` at `e69a78936d5646c64b4d67fe92e098c4658a3b78`. **Evidence:** `auth-binding-preflight.mjs` at `436882b972962ad77d3006be0fe86feaf0970ed8`, 14/14 synthetic checks; result SHA256 `8a8aec816d7ddab51f94f1f857e6148e686521412d8276aec30598f5e5a9c361`. Full trace: `route-candidate-report.en.md`.

## Required server contract

Supply `authorizeProject(req, projectId)` to the route. It must look up the current Better Auth session on the server (`auth.api.getSession({ headers: new Headers(req.headers) })`), require a valid `user.id` and future `session.expiresAt`, then consult an authoritative account-to-project grant source for exactly this registered key. Return `{ actorId: user.id, projectId, role: 'owner' | 'project', expiresAt: <epoch milliseconds> }` only for a current grant; otherwise return `null`. Keep the unavailable account-runtime case null. The route rechecks these fields on every open and returns 403 when the adapter is absent.

Use `cfg.projects` only for the registered key-to-folder binding. The route takes the document path from the current server-side `loadProjectMaterials` references and reads it through the workspace guard/preview. Never accept account ID, role, root, path, or membership from the browser, the local token, `/api/account/me` JSON, or agent/cycle `role` fields.

The exact missing product interface is narrow: `createMonitorAccountRuntime` must expose a server-only session lookup (it currently exposes `handle` and `close`), and the server must provide an authoritative account/project grant lookup (the current project registry contains folders, not account grants). Until both exist, leave the product route unmounted or pass no authorizer so it fails closed. The source module also needs package inclusion before installation.

## Acceptance matrix from the isolated fixture

| Actor and request | Expected | Verified |
| --- | ---: | --- |
| Alpha owner opens Alpha `guide.md` | 200 | Yes |
| Alpha owner opens owner-only Alpha `private.md` | 200 | Yes |
| Alpha member opens Alpha `guide.md` | 200 | Yes |
| Alpha member opens owner-only Alpha handle | 404 | Yes |
| Alpha member guesses Beta key and valid Beta handle | 403 | Yes |
| Beta member requests Alpha document | 403 | Yes |
| Beta member opens registered Beta document | 200 | Yes |
| Owner guesses an unregistered project key | 403 | Yes |
| Missing, forged, or revoked account session | 403 | Yes, each |
| Foreign opaque handle used under registered Alpha | 404 | Yes |
| Client adds `role` or raw `path` query fields | 400 | Yes |

All accounts, grants, documents and roots above were synthetic. This is a route-owner integration contract, not evidence of an installed product authorization policy. No shared auth, runtime, monitor, UI or live data changed.
