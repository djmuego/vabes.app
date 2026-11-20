# Registered project binding for Materials

The isolated route now captures a frozen `{ projectId, workspaceRoot }` from one registered project entry per open, before awaiting session or grant lookup. The request supplies only the project key and opaque document ID. The adapter receives the captured record and returns the authorized project and folder with the actor, role and expiry. The route requires both fields to match before listing. The catalogue and the preview use the captured folder. A later open resolves the registry and permissions afresh.

## Integration ownership

| Owner | File or interface | Delivery |
| --- | --- | --- |
| Account runtime | `app/lib/monitor-account-runtime.mjs` | Provide server-only `getSession(req)` using the existing account session. Return `{ user: { id }, session: { expiresAt } }` or null. |
| Project access | `getProjectGrant({ actorId, projectId, workspaceRoot })` | Supply the authoritative current grant for that account and registered project binding. Return `owner`, `project` or null. The backing implementation file remains to be identified by the access owner. |
| Materials route | `app/lib/project-materials-authorizer.mjs` and `app/lib/project-materials-open-route.mjs` | Use this pair together. The callback now accepts `(req, record)`. The returned decision must include the matching `workspaceRoot`. The registered record must contain an explicit absolute folder. |
| Monitor integration | `app/monitor.mjs` | After review, supply the current project registry, the two access callbacks, catalogue loader and workspace guard. Product mount remains pending. |

## Offline evidence

From base `6560756689b518ef2260a63f7e25059d17a7ccb3`, the two focused Node test files passed 10/10 with zero skips. The added case verifies one registry lookup per open, the folder sent to the grant lookup, the catalogue root, and the document contents returned by the actual preview reader. After a registered folder changes, the next open requires permission on the new folder and denies it before listing. A decision with a missing or different root also yields 403.

The updated `auth-binding-preflight.mjs` passed 14/14 using the actual adapter, in-memory Better Auth, synthetic grants and roots, the catalogue source and the file guard. The updated `route-candidate-browser.mjs` passed 22/22 with its synthetic authorization callback, including preview, deleted document feedback, foreign or expired access, and Back to the same project and filter.
