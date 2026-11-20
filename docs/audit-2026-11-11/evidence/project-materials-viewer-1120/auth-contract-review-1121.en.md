# Materials authorization contract review

The authorizer, route, viewer and focused tests match revision `d15c8a1ca3d835d75a7f752d47323100c0180a18` in the isolated worktree. One run of `node --test app/lib/project-materials-authorizer.test.mjs app/lib/project-materials-open-route.test.mjs` passed **9/9** with zero skips. The run used in-memory Better Auth accounts, synthetic grants and documents, the candidate route, and one headless Edge context for the actual viewer.

| User case | Observed result |
| --- | --- |
| Signed-in project owner or member opens a registered document in their project | 200. The member sees the Markdown preview in the viewer and Back restores the Materials list in the same project. |
| Project member opens an owner-only document handle | 404. The viewer says the file is unavailable and Back restores the list. |
| Signed-in member of another project or signed-out viewer opens the document | 403. The viewer says access was denied. Back was checked after the foreign-account refusal. |
| Invalid or expired session, unavailable grant lookup, or unknown project | The authorizer yields no decision. The route denies access without an authorized actor. |
| Document is deleted before preview | 404 with the missing-document response. |

## Required before mounting the route

The account owner needs to expose a server-only session lookup with the shape expected by the adapter, `{ user: { id }, session: { expiresAt } }` or null. The project access owner needs to supply the authoritative `getProjectGrant({ actorId, projectId, workspaceRoot })`, returning `owner`, `project` or null. The current monitor account runtime exposes an HTTP handler and the project registry provides folder records. The reviewed product interface supplies neither of these authorization callbacks.

The route owner must bind the grant, catalogue and preview to the **same registered project record for the entire request**. The authorizer reads the workspace root before its asynchronous checks and returns the actor and project key without the root (`app/lib/project-materials-authorizer.mjs:22`, `:33`). The route then reads the registry again (`app/lib/project-materials-open-route.mjs:68`, `:77`). The project registry permits folder changes for eligible projects (`app/project-registry.mjs:148`). Resolve one request-scoped project record for both callbacks, or verify that the authorized root and the read root match before loading the catalogue. The existing registry-change test covers changes after catalogue loading starts. This earlier boundary was identified by code inspection.

Product mount remains blocked until the account and project access callbacks and the shared project binding are reviewed. The candidate route denies a missing authorization decision with 403.
