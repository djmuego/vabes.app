# PROJECT-MATERIALS-SOURCE-1120 — scoped document discovery handoff

Candidate is stacked on `PROJECT-MATERIALS-1120` `c9b5abbee938f41f7bda92b07f81563e412a39fe`. This is a server-side source module and isolated proof; it is not wired to the running application or a project page. The module does not load real project data during tests and does not modify the existing workspace guard, viewer, monitor, HTML, project data or original illustrations.

## Source contract

`loadProjectMaterials({requestProject, scope, listWorkspaceFiles})` accepts a **server-created** scope `{projectId, workspaceRoot, role:'owner'|'project', authorized:true}` and the existing `listMcpWorkspaceFiles` guard. The integration owner must authenticate the caller and derive the project ID, registered canonical folder, role and `authorized` from trusted server-side state, never request JSON. In particular, the guard binds an allowed key and a configured root separately; it cannot independently prove that a project key belongs to that root. The integration must validate the registry's exact key-to-root binding before calling. Without this, a misbound root can expose another project's data. A mismatched key or unauthenticated scope yields `unavailable` and no records.

The module injects only a single-project guard environment, verifies the workspace root is listable, and reads listings for `knowledge/prompts`, `skills`, `methodologies`, `owner-prompts`, `repos`, and `stacks`. Missing category folders are empty only after the root is verified. Any other listing error, foreign/invalid response or truncation makes the entire snapshot `unavailable`. A nonowner does not list the owner-prompts folder at all. Only top-level `.md` and `.txt` documents reported as regular files by the guard become records; no automatic recursion, external link fetch, repository execution, install, curation approval or direct URL extraction occurs. The real guard filters hidden and sensitive names and rejects symlinks/junctions. A repo/stack document is a local document describing a reference, not an assertion that its target was checked.

Return value is `{snapshot,references}`. `snapshot` is compatible with `projectMaterialsView` from `c9b5abb`; it includes filename titles and deterministic per-project IDs/opaque handles, not absolute roots or relative paths. `references` is a `Map` from `openId` to `{projectId,path}` for **server use only**; never serialize it to a browser, log, or another user. A predictable hash is an identifier, not a capability or proof of permission. Keep the map associated with the authenticated project/session and discard on scope or document change; reconstruct if necessary.

## Handoff to the document viewer owner

Opening and Back remain in the existing viewer owner's scope. For an open request, authorize caller/project/role again, look up the handle only in that caller's project-scoped map, verify owner-only category/role again, and pass its relative path to the existing guarded viewer. Do not accept a path or root from the client and do not use the handle alone as authorization. `readMcpWorkspaceText` fixture proves the same project opens, a foreign project is refused and a file deleted after listing returns `not-found`; it is **not** a proposal to bypass the viewer's own checks. The viewer owner must reconcile the exact handle interface and Back/project selection semantics with the current implementation. The UI owner may pass only the snapshot to `projectMaterialsView`; show `unavailable` separately from successful `empty`, keep the owner filter opt-in, and preserve selected project on navigation. Guarded source listing and viewer open remain separate review and route-integration steps.

## Fixture evidence and reproduction

From `.worktrees/codex-library-ux-1119`, run:

```
node --test app/lib/project-materials-source.test.mjs app/lib/project-materials-catalog.test.mjs app/lib/library-art-static.test.mjs app/lib/dashboard-browser-modules.test.mjs
```

24/24 passed. The source fixture imports the actual read-only primary `app/lib/project-workspace-file-guard.mjs` (currently untracked) and pins SHA-256 `098be4347da82145861187fa4a6b558ff9ba0af15d1a2261a8a423c4b35f7913`; set `VABES_PROJECT_GUARD` to an equivalent pinned copy for a different checkout. Fixtures create and remove only temporary directories: two projects with distinct real local Markdown/text documents, empty and unavailable roots, owner/nonowner views, mixed/mismatched scopes, truncation, hidden/secret filenames, deleted target, foreign project and junction escape. The projection search returns records from the actual listing. All three existing WebP files also passed exact bytes on loopback with the isolated explicit static handler. The current monitor is not wired to that handler and the SVG icon route is separate.

## Remaining integration gates

Independent security review must verify trusted project/registered-root/role binding, guard version and per-open authorization; the source module cannot establish those facts. The viewer owner must accept the server-side mapping and preserve opening/Back, including missing/moved documents. The project UI and monitor owners must separately wire their owned surfaces, distinguish load/error/empty and project switches, and integrate the previously proposed three-file illustration route. Real project folder inventories, nested discovery, vetted external links, approval gates and owner acceptance remain unverified. No live reads, writes, restart, provider, cycle or deployment were performed in this slice.
