# Knowledge Library — validation, seed records and release gates

Draft 0.1.0, 2026-11-10. No implementation assignment or live validation is authorized by this document. The current work writes documentation only.
Parent: [main specification](../knowledge-library-curation-1110.en.md).

## 1. Real initial content and honest status

Initial catalog seed candidates are only these two real materials. A seed import reads and verifies the existing bytes; it does not invent a new approval. Preserve other legacy internal entries in their current internal view. Do not bulk-import the old list of eleven external candidates as trusted content.

| Field | Vibe method | Vabes MCP server |
| --- | --- | --- |
| entryId | vabes-business-obsidian-method | vabes-mcp-server |
| source | library/method/vibe/README.md and manifest.json | MCP/README.md and MCP/manifest.json |
| known versionLabel | 1.0.0 | 1.2.0 |
| primaryType/contentMode | methodology / template | mcp-server / executable |
| initial purpose | Brief, module plan, tasks, acceptance and bounded onboarding | Local project facts, documentation and bounded architect note |
| availability before publication checks | Local readable package; reference/preview | Local documentation/reference; runnable status only for actually tested combination |
| key evidence to re-read | Manifest file paths/digests and original/adaptation distinction | README capabilities and installation limitations; manifest draft-not-published |
| rights | Record actual copyright/license terms; no invented MIT grant | Separate Vabes code/package rights from MCP SDK dependency license |
| artifact identity | Recompute manifest and delivered file/ZIP hashes | Recompute exact MCPB/server artifact hashes; retain manifest/entry-point relationship |
| public release status | Not inferred from local existence | Not published in official registry; clean-machine client installation not established |
| required limitations | No automatic project migration or proven savings | Nine tools, eight read/check plus one note writer; no cycle control or arbitrary file write |

Descriptions are sourced from local documents, not new test results. A future import must verify manifest paths against an approved distribution root and include missing-file/hash-mismatch failures. Readable source may include historical links outside the portable bundle; show this limitation rather than silently copying private sources.

For MCP distinguish:
- The app's MCP host/client integration.
- The Vabes MCP server.
- Per-client registration in Codex, Cursor or Claude.
A label or package on disk cannot demonstrate all three work end to end.

No initial video, flower-shop starter, payment plugin, framework library or security badge is fabricated to fill the UI. If search lacks a curated result, external discovery may return explicitly unreviewed candidates.

## 2. Definition of done per future slice

Each slice supplies a declared write set, base revision, pure contract tests, meaningful integration tests, source references and limitations. Changes to shared app entry files wait for one integrator. Test doubles must be default for provider, scanner, filesystem side effects and runner operations.

Source complete, offline tests passed, applied to runtime, owner accepted and publicly released remain distinct fields. Passing this matrix offline does not claim public deployment or compatibility on a real clean machine. No broad test or live provider call is required merely to edit these documents.

### KL-01 — contracts and adapter
- Validate IDs, immutable versions, exact digests, enum values, body limits and localization.
- Unknown legacy trust/compatibility becomes unknown.
- Existing legacy IDs/API fields survive; aliases cannot collide.
- local ownerPublish entitlement still enforced; no security role inferred from payment.
- Read projection cannot expose private fields.

### KL-02 — snapshots and seed import
- Real source files exist; hashes match actual bytes.
- Atomic complete snapshot and deterministic rebuild.
- Import is repeatable, old records preserved, no fabricated reviews.
- Public allowlist strips paths/contacts/private evidence.
- Catalog signature, if used, validates expected publisher and digest; invalid/unknown key cannot enable executable distribution.

### KL-03 — search and browsing
- Three primary tabs and five shelves only.
- Task-based lexical search finds the method and disambiguates MCP host/server.
- Compatibility and source/check state are visible.
- Empty/offline/partial loading and keyboard/mobile states work with two real entries.
- Index generation matches snapshot or explicit fallback is shown.

### KL-04 — saved/bindings
- Save does not execute/install.
- Binding preview identifies source version/digest, affected project/modules/files and permissions.
- Apply rechecks project ACL and destination hashes.
- Context cap and omissions are visible; revoked material excluded.
- Rollback preview does not overwrite user edits.

### KL-05/06 — intake and review
- Authenticated bounded submissions, IDs, privacy, duplicate handling and appeals.
- No public trust promotion from a submission or link preview.
- Reports identify exact candidate digest, tooling/environment and not-run/inconclusive states.
- Curator permissions/STOP/HOLD/budget enforced outside model instructions.
- Executable dynamic test cannot touch normal host/user credentials.

### KL-07 — publish/update/revoke
- Initial human publication route or separately enabled low-risk policy route behaves as specified.
- New code/digest/permission changes enter quarantine.
- Revoke updates readers/bindings without deletion or broad process control.
- Concurrency/idempotency/crash cases preserve one valid current snapshot.

### KL-08/09 — adapters/guide
- Same entry/version across app/public/Luna test adapters.
- No actual Luna changes in a Vabes-only slice.
- Guide search works without a model; model answers cite real permitted sources.
- Internet candidates distinct from reviewed catalog; automatic candidate save is deduplicated.
- Routine bounded checks do not repeatedly ask owner approval; exceptions and new permissions do.

## 3. Contract and data test matrix

| ID | Fixture/action | Expected result |
| --- | --- | --- |
| C01 | Duplicate entry/alias/version IDs | Rejected deterministically; no shadowing. |
| C02 | NaN, unknown enum, oversized request, prototype key | 400 invalid-input before writes. |
| C03 | Relative traversal, absolute artifact path, escaping junction/symlink | Rejected; no outside-root read/write. |
| C04 | Mutation without project ACL but active license | Denied; no project existence disclosure. |
| C05 | Local ownerPublish license true but no catalog role | Global publish denied. |
| C06 | Publisher role but local license false | Local licensed custom-publish still denied; global editorial role evaluated independently. |
| C07 | Same idempotency key/same payload; same key/different payload | Original result; then 409 conflict. |
| C08 | Two publish requests with same expected revision | One commit; loser 409, no lost version. |
| C09 | Crash before snapshot pointer advance | Old snapshot remains readable; temp files not exposed. |
| C10 | Broken legacy JSONL row | Quarantine/report row ID; preserve source, do not silently drop. |
| C11 | Source changes under version label | Digest changes, prior reviews invalid for new candidate. |
| C12 | Catalog dependency revoked/cyclic/unresolved | No runnable recommendation; explicit reason. |
| C13 | Public export with local path/contact/private report | Validator fails or strips by explicit allowlist; test exact output. |
| C14 | Signature valid for wrong publisher/artifact | Verification fails; no trust upgrade. |
| C15 | Read inaccessible private ID | Same 404 behavior as absent; no timing-rich detail. |
| C16 | Quota exceeded during download/decompression | Paused-capacity, incomplete bytes remain quarantined. |
| C17 | LRU/cache eviction | Never deletes source project, active binding or installed file. |
| C18 | Expired consent/entitlement | New affected action denied; local data and revocation notice retained. |

## 4. Search, external discovery and guide matrix

| ID | Query/situation | Expected result |
| --- | --- | --- |
| S01 | Exact known catalog ID | Exact item first, stable order. |
| S02 | "с чего начать проект" / "project brief" | Method found via title/tags/synonyms with reason. |
| S03 | "MCP Vabes" | Server/host distinctions explicit; no invented compatibility. |
| S04 | "меню для сайта", framework/version known | Version filter applied; tested/declared/unknown separated. |
| S05 | Framework unknown | At most one useful clarification; generic path remains available. |
| S06 | Flower-sales app, internal empty | Honest internal empty plus external candidates when enabled; no fake storefront entry. |
| S07 | Relevant external result repeats across searches | One canonical candidate, multiple observation records; no duplicate catalog item. |
| S08 | Provider timeout, another succeeds | Partial usable result groups, source-specific error and retry. |
| S09 | GitHub quota/auth missing | Honor reset/auth-required; no token leak/account rotation. |
| S10 | Cancel while provider fetch pending | Abort and stop further pages; late result cannot auto-publish. |
| S11 | External search disabled | No external requests, including guide embeddings/reranking. |
| S12 | Private project query without send consent | Local-only use; sanitized generic external query or block. |
| S13 | Private GitHub result under explicit auth | Private cache/saved record only; excluded from global candidate enrichment. |
| S14 | Prompt-injection text in candidate/README | Render as source data; no privileged tool/action induced. |
| S15 | Revoked version cached in lexical/vector index | Removed before ranking/context, even if stale index still contains it. |
| S16 | Hybrid backend missing/fails | Lexical results retained; no mandatory paid fallback. |
| S17 | Web version/engine license unverified | Unknown label, no fabricated exact compatibility or license. |
| S18 | Context overflow | Bounded sections with omissions and version manifest; no silent full-library load. |
| S19 | Guide model unavailable | Search/filter UI usable, no fake conversational completion. |
| S20 | Stars high but evidence absent | Popularity does not generate security/quality badge. |
| S21 | Source deleted/redirected since caching | Stale/deleted reason, no false live claim. |
| S22 | Access changed after indexing | Recheck at read/context stage; no citation body leak. |

Relevance pilot: maintain 20–30 synthetic/public judged queries spanning beginner/advanced, exact names, RU/EN, missing results and compatibility conflicts. Judge task usefulness and erroneous recommendations separately. Compare lexical baseline and optional hybrid with identical filters, catalog revision and query set. Record p50/p95 latency, peak RAM, index size, build time and provider usage. No "better" claim from one cherry-picked query.

## 5. Curator and security matrix

Use harmless synthetic files and fake scanner/executor adapters by default.

| ID | Candidate/check | Expected result |
| --- | --- | --- |
| R01 | Scanner unavailable/outdated definitions | not-run/stale/inconclusive, never pass. |
| R02 | Model asserts scanner passed without report | Rejected evidence type. |
| R03 | DNS rebinding/private IPv6/mapped IPv4/redirect to metadata host | Network gate denies connection. |
| R04 | Cross-origin redirect after auth | No forwarded credential/cookie. |
| R05 | Archive traversal/bomb/escaping symlink | Reject before unpacking outside quota/root. |
| R06 | Fake postinstall or workflow with dangerous effects | Finding and blocked executable status; never execute in triage. |
| R07 | Dependency lock changes under same release name | Fresh dependency/security review. |
| R08 | Dynamic profile lacks approved isolation | blocked-profile; no local-host fallback. |
| R09 | Sandbox requests forbidden network/files/process persistence | fail/quarantine with bounded evidence. |
| R10 | Runner timeout, stop, lost lease or restart | No duplicate launch; reconcile journal, explicit incomplete result. |
| R11 | Owner/submitter tries self-approve executable | Denied; independent security/publisher checks. |
| R12 | Skill requests disabling host permissions | Reject authority expansion; metadata cannot override host. |
| R13 | MCP annotation says read-only, fixture writes | Behavioral mismatch; annotation not accepted as enforcement. |
| R14 | Factual claim unsupported/outdated | Claim ledger needs correction; no confident recommendation. |
| R15 | Transcript correct, visual step unverified | Text-only evidence scope; no claim visual flow tested. |
| R16 | Missing redistribution rights | Link-only if otherwise allowed; no copied media/code distribution. |
| R17 | Current accepted revision changed by submitter | Approval invalidated, new revision in review. |
| R18 | Prior approved low-risk reference policy, all objective gates pass | Audited metadata-only publication allowed without per-item owner prompt. |
| R19 | Same policy encounters executable/copy rights uncertainty/new permissions | Quarantine; cannot use informational auto-publish route. |
| R20 | Policy quota/expiry/kill switch hit | Pause automated publication, preserve candidates. |
| R21 | New incident affects published dependency | Affected recommendation/collection degraded, binding notice, no automatic destructive cleanup. |
| R22 | Rollback target is itself revoked | Denied; no safe alternative state. |

## 6. Accessibility and visual acceptance

Verify actual rendered UI after implementation, not just DOM assertions:
- Desktop 1280 and 1440 widths; narrow 320/375 CSS px; 200% zoom.
- Keyboard search, filters, tabs, cards, save, dialog, submission and Cancel; focus restored.
- Screen-reader names, status announcements and no color-only badges.
- Reduced motion, no 3D support, slow GPU, image unavailable and sound disabled.
- Long Russian titles, absent English translation, large counts and missing thumbnail.
- Partial results do not move focused controls or hide Cancel.
- No empty decorative graphs, invented scan progress or unearned success animations.
- Short video captions/transcript visible; external embedding disabled when permissions unknown.

Optional 3D passes a separate measured load/performance budget, uses the existing identity and static fallback. Its failure cannot block library acceptance.

## 7. Operating controls and routine autonomy

An approved policy authorizes routine bounded metadata collection, duplicate resolution, factual checks and candidate creation without one approval per step. Implement tool authorization as the intersection of job scope, provider consent, role, policy version and remaining budget.

Low-risk informational auto-publication is OFF until an owner explicitly adopts that policy. Once enabled, deterministic eligible cases publish through a dedicated policy principal with full audit; a curator model cannot simply mark itself publisher. Policy eligibility excludes executable/downloadable code, new permissions, private sources, uncertain redistribution, material disputed claims and regulated high-stakes guidance. Publish source-link metadata with narrow labels only. Default cap ten/day; one policy kill switch and immediate rollback/revoke. A human reviews a sample and all exceptions. These limits are a proposed operating policy, not a live automation.

Metrics distinguish candidate creation, factual approval, executable testing and publication. "Library grew" must not imply "all items safe". Auto-publication eligibility is tested against the recorded policy version and exact digest; changes to policy require a new audit event.

## 8. Pilot and release acceptance

After owner selects UX and separately authorizes implementation:
1. Offline contract/search/UI prototype using the two actual local seed materials and synthetic unpublished fixtures.
2. Owner reviews simple browse/find/save/project-preview flows.
3. Limited authenticated intake with manual review, no executable installations.
4. External discovery pilot with bounded generic queries and no private data.
5. Curator policy evaluation in isolated fixtures; explicit activation only after controls pass.
6. Optional low-risk reference publication policy, independently reviewed executable path later.
7. Public/Luna adapters tested against sanitized snapshot; deployments and Luna changes require their own task scope.

Release checklist:
- Three-tab skeleton and source split accepted by owner.
- Every public entry has exact identity, provenance, rights status and honest check scope.
- No critical contract/privacy/authorization/revocation failures.
- Scanners and provider failures produce unknown/partial states.
- Cache/storage limits and retention configured; actual usage measured.
- Published export has no private fields or fabricated seed data.
- Existing legacy library, local license gate and project state preserved.
- Source/offline/runtime/owner/publication statuses recorded separately.

Documentation completeness checklist for this draft:
portrait and wireframe; three tabs/five shelves; all requested formats; natural-language guide; internal+web/GitHub discovery; automatic candidates; reuse-before-write; version/digest/license/dependencies; source-split trust; cost/context; private project boundary; RBAC vs ownerPublish; curator/static/dynamic/factual checks; updates/revoke/rollback; submissions/anti-abuse/credit; APIs/storage/capacity; UI states/accessibility; real seeds; proposed slices and acceptance tests. No item in this list means the corresponding product feature is already implemented.
