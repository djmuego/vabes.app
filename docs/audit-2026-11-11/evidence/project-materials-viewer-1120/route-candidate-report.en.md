# PROJECT-MATERIALS-ROUTE-CANDIDATE-1120

## Candidate

- Base: `d392c9516d879cff37bd61baa1d1d0a2e52184f2` on `codex/project-materials-viewer-1120`.
- Exact isolated source: `app/lib/project-materials-open-route.mjs` plus its focused test and this browser fixture/report. No monitor, account runtime, catalog, source, page, installer or live files changed.
- Contract: `GET /api/project-materials/open?project=<registered-key>&id=doc:<sha256>` returns the existing chat-files preview JSON with `no-store` and `nosniff`. The route checks the loopback host/origin/token, requires a trusted `authorizeProject(req, project)` decision on every open, checks actor ID, project, role and expiry, derives the root from the registered project record, recreates the current source references, and resolves only a current opaque handle. The preview is bound to the same root even if the registry object changes while listing.
- If `authorizeProject` is absent or rejects, the route returns 403. It never accepts a role, root or path from query parameters. Missing/foreign handles return 404; unavailable source returns 503; a deleted document returns 404. The response does not include an absolute path.

## Evidence

- `node --test app/lib/project-materials-open-route.test.mjs`: 7/7 pass. Includes an absent authorizer, expired/foreign actor, owner-only handle, deleted file, local gate and registry mutation.
- `node docs/audit-2026-11-11/evidence/project-materials-viewer-1120/route-candidate-browser.mjs`: 22/22 pass. Uses the actual route module, source `a620b73338eefbda2ccbe45eba7d68e281a85efc` (file SHA256 `3b3e6df33e86a163f026dbabdcab8fc98c45d8eb19421d68a4287068775c29ea`), workspace guard, chat-files preview and viewer file SHA256 `ab3e41be5860f1295d2825e82b7bbe993a8b8b0a8132b94cb990ee1b51689333`. Synthetic account decisions and temp project roots only. Allowed Markdown/TXT, foreign/project/owner/expired refusals, stale/deleted feedback, same-page Back and restored filter pass; no popup, page error, external or raw-path request. Captured result: `.tmp/project-materials-viewer-1120/route-candidate/result.json`, SHA256 `aa35241d64b44bb1a1654a4fa59f9175b4fe6f42ab3d27fe42899302f6fd883c`.
- Node syntax and staged whitespace checks pass.

## Smallest integration blocker

`createMonitorAccountRuntime` currently returns `available`, `handle`, and `close`, but no authenticated-session lookup for another route. `app/monitor.mjs` only delegates `/api/account/*` and `/api/auth/*` to that handler; `/api/chat-files` has a local-token gate without an account/project-role decision. The existing account API can call `auth.api.getSession` internally, but that result is not exposed as a trusted monitor interface. No verified account-to-project role mapping is present in this route interface. The local token must not be treated as a project role.

The integration owner must supply one server-owned `authorizeProject(req, projectId)` adapter that obtains the current authenticated account session, checks expiry and the project's membership/role from a trusted server source, and returns `{ actorId, projectId, role: 'project'|'owner', expiresAt: <epoch-ms> }`. It must return null on failure. Mount this route only with that adapter and the registered project map, `loadProjectMaterials`, and `listMcpWorkspaceFiles`. Do not derive the decision from the request body, query, browser state, or the local token. The source module must also be included in the installation package.

This candidate is fail-closed and is not installed in the product monitor. The synthetic browser check does not establish a real account login, project ACL, full-page Materials mount, or the separate origin-module navigation fix.
