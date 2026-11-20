# Vabes Knowledge Library — proposed product and implementation specification

Version: 0.1.0-draft, 2026-11-10.
Status: UX proposal awaiting owner choice. NOT implementation approval, an assignment, permission to deploy, or permission to run a curator.
Owner-facing portrait: [Russian product document](../.business/Библиотека%20знаний%20Vabes%20—%20продукт%20и%20сценарии.md).

## 1. Reading order and authority

1. This file: scope, decisions, architecture, migration and proposed slices.
2. [01-contracts](knowledge-library/01-contracts.en.md): entities, schemas, storage, authorization and APIs.
3. [02-curation-security](knowledge-library/02-curation-security.en.md): review procedures, isolation, factual quality and lifecycle.
4. [03-search-ui](knowledge-library/03-search-ui.en.md): navigation, search, guide, binding and interface states.
5. [04-validation](knowledge-library/04-validation.en.md): fixtures, acceptance tests and rollout gates.

These files form one draft. Detailed contracts use normative MUST to describe the proposed implementation if adopted; they do not override the owner or authorize execution now. Existing source documents remain intact. Conflicts are recorded as decisions before implementation. User-facing text is Russian with optional English localization; agent specifications and comments are English.

Owner steering supersedes the earlier six-destination idea: THREE primary tabs, not six. Present the portrait and browse/find/add flows for discussion before assigning slices.

## 2. Product result and scope

A person finds a useful material by describing a task, sees the exact scope of its checks and requirements, saves or binds a pinned version, and can propose an improvement. The same published item/version is read by Vabes, its public library surface, and a future Luna adapter. Private project documents and memory never become shared merely because a shared skill references them.

Proposed primary tabs:
- Catalog: search-first default landing, five task shelves and format facets.
- Collections: curated ordered routes, including learning routes.
- My library: saved items, project bindings, updates and own submissions.

Five shelves: Start a project; Code and solutions; Agents and connections; Quality and verification; Learning and methods. Shelves are filters over one catalogue. Formats are facets: repositories, code libraries, starter projects, stacks, snippets/patterns, prompts, skills, methods, plugins, MCP servers/tools, guides, short videos, examples/tests/checklists.

Curator review is a role-gated workspace. The existing Ori identity is the optional library guide. A supplied 3D representation is an optional lightweight presentation layer; no new models/animations or permanent model sessions are required. A guide has no curator or publisher privileges.

Initial delivery excludes arbitrary code execution, a plugin marketplace/payment system, automatic cross-project synchronization, external registry publication, model training, bulk repository import, and automatic changes to Luna. These remain separate decisions.

## 3. Existing sources to reuse

| Existing component | Reuse | Required boundary/change in a future slice |
| --- | --- | --- |
| app/lib/vabes-stack-library.mjs | Stable legacy IDs, internal entries, catalog loader | Adapter to versioned catalog; remove unconditional malware-check marketing claim; distinguish app MCP host from Vabes MCP server. |
| app/lib/stack-library-contrib.mjs | Local suggestions/custom entries, file-oriented persistence | Submission IDs, ownership, revisions, idempotency, locking, validation, review states; do not silently treat old entries as reviewed. |
| app/lib/monitor-stack-library-api.mjs | Loopback API integration and local token/origin patterns | Legacy compatibility projection, new scoped policy checks and strict schemas. Existing ownerPublish is an entitlement only. |
| app/lib/knowledge-library-structure.mjs | Existing project-knowledge subsection aliases | Keep project knowledge navigation compatible; do not make its four legacy subsection IDs the public library IA. |
| app/lib/library-companion.mjs | Ori identity, propose CTA, current localized copy | Guide UI only; no privileged review tools in a browsing conversation. |
| app/lib/stack-library-link-preview.mjs | Preview extraction and timeout concept | Replace network boundary with DNS/IP/redirect-aware fetch gate before accepting untrusted links at scale. Metadata remains unverified. |
| library/method/vibe | Real method package, templates, SHA-256 manifest | Versioned catalog reference, hash verification and disclosure; no automatic migration of projects. |
| MCP/README.md and MCP/manifest.json | Real server 1.2.0 entry and limitations | Preserve local/draft registry status and per-client compatibility evidence. |
| Existing Vabes knowledge MCP | Existing search/read of local docs | Separate adapter for shared published catalog; private allowlists must not be widened as a side effect. |

Legacy GET /api/stack-library remains an internal-library compatibility surface. Its live/planned/reference status is not a security assessment. Existing local publish must not become global publication. Unknown legacy review data maps to unreviewed with no positive badge.

Current source gaps are not claims that the new features already exist: there is no demonstrated global curator, universal malware guarantee, automatic trusted update pipeline, or validated clean-machine installation of MCP 1.2.0.

## 4. Canonical architecture

~~~text
Author/project source ─┐
Community submission ─┴─> quarantine + submission log
                             │
                 static/factual/isolated checks
                             │
                 independent decision + publisher
                             │
                 immutable catalog version + evidence
                             │
                 sanitized published snapshot / API
                      ┌──────┼──────┐
                 Vabes UI  public UI  Luna adapter

Private project docs -> local project ACL -> private search/context
Saved items + project bindings -> local user/project store
~~~

The catalog stores identifiers, metadata, published content where permitted, version pointers and review provenance. It does not own source project files or their permissions. The existing shared/library index can link to canonical IDs; it must not evolve into a competing editable catalog.

Logical storage may initially be files plus an index. Implement one repository interface so a later database does not change clients:
CatalogRepository.getEntry/getVersion/listVersions/querySnapshot;
SubmissionRepository.append/get/listMine/transition;
ReviewRepository.append/getForDigest;
PublicationRepository.commitSnapshot/getCurrent/getRevocations;
BindingRepository.preview/apply/list/rollback.

All write implementations are atomic, bounded and concurrency-controlled. Append-only events plus immutable version records preserve auditability; mutable pointers and search indexes are rebuildable projections. Do not build a second autonomous orchestrator. A curator job uses the existing bounded executor abstraction, only after a separate approved activation.

Public export uses an explicit field allowlist. Filesystem paths, contact details, raw submissions, private reports, authorization tokens, project IDs and unpublished bodies are never copied to the public snapshot. Public APIs cannot proxy arbitrary local file reads.

## 5. Core invariants

1. Stable entry ID identifies a material; version + content digest identifies what was reviewed.
2. Publication, quality, security and compatibility are independent dimensions.
3. A new digest cannot inherit an old executable safety result.
4. Link preview, popularity, author assertions and model confidence are not verification.
5. The curator agent recommends. Human publication is the initial default; an explicitly enabled policy may publish low-risk reference metadata through a separate policy principal. Executable items require independent security review and human publication.
6. A local active license does not grant editorial/security roles.
7. Saving, binding, installing and executing are separate effects.
8. A material cannot grant new filesystem/network/provider access through its text.
9. Shared catalog access never grants private project access.
10. Search excludes inaccessible/revoked content before ranking or generation.
11. Unsupported or unperformed checks remain unknown/not-run, never pass.
12. Updates, permissions changes and revocations are visible; no silent latest-version installs.
13. Existing work remains stopped unless separately authorized; documentation creates no schedule or loop.
14. Full catalog utility exists without paid embeddings, guide chat, 3D rendering or cloud services.

## 6. Commercial and access contract

Public metadata may be browsed without purchase. Existing local ownerPublish stays a commercial capability under the established license gate. Global publication requires catalog.publisher in the correct organization, valid review evidence and concurrency checks, regardless of local license status. A dedicated policy publisher may handle reference-only records under an explicitly enabled, versioned low-risk policy; it is not the guide or curator model.

Content entitlement, project access, runtime permissions and service usage budgets are separate. UI explains the failed gate precisely: sign in; unavailable in your entitlement; insufficient role; unreviewed version; incompatible client; external provider cost; project access denied.

Basic templates remain aligned with the existing product direction; this specification sets no prices, billing routes or paid-provider defaults. Record unknown external cost explicitly. Never switch a user from a subscription route to API credits to make a library action work.

## 7. Proposed slices, dependency order and ownership

No slice below is dispatched. Each requires a bounded task/specification, declared files, PASS criteria and current owner scope after UX selection.

| Slice | Depends on | Deliverable | Minimum acceptance |
| --- | --- | --- | --- |
| KL-01 Contracts and legacy adapter | UX selection | Strict entities, policy functions, repository ports, old-ID adapters | Invalid values rejected; legacy reads unchanged; no trust promotion. |
| KL-02 Published snapshot and seed import | KL-01 | Immutable version/digest records and public allowlist | Only method 1.0.0 and MCP 1.2.0 imported as real initial candidates; secrets/private fields excluded. |
| KL-03 Search and simple browsing | KL-02 | Deterministic search, three-tab UI, five shelves, details | Real results, stable ranking, useful empty/error states; keyboard/mobile checks. |
| KL-04 Saved items and project bindings | KL-01, KL-03 | Local bookmarks, dry-run binding, pinned context manifest | No execution, no file overwrite, permission escalation or cross-project leak. |
| KL-05 Submissions and review workspace | KL-01, KL-02 | Submission revisions, abuse limits, audit, curator queue | No submission immediately public; own-only status; escaped untrusted content. |
| KL-06 Review pipelines | KL-05 | Static/factual adapters and isolated-runner contract | Timeout/cancel/unknown handled; no normal-host execution; reproducible reports. |
| KL-07 Publish, update, revoke and rollback | KL-02, KL-06 | Human/policy publication gates, diffs, quarantine, revocations | Concurrent publish safe; new hash rechecked; retired version never silently applied. |
| KL-08 Public and Luna read adapters | KL-03, KL-07 | Same-ID/version read contract and export | No private data, no changes to Luna without its own authorized task. |
| KL-09 Guide and optional hybrid retrieval | KL-03, KL-04 | Citation-based guide, optional local semantic retrieval | Useful fallback without model/network; no curator capabilities or prompt-injection promotion. |

Start with a small manual-reviewed catalog and reference/text use. Executable distributions remain unavailable until KL-06/07 gates pass for their exact combinations. Hybrid search and 3D presentation are later enhancements; they are not required for the first useful path.

Shared files such as monitor.mjs/index.html receive one integration writer after pure modules are released. No wholesale rewrite of the existing stack library. Existing IDs remain resolvable via aliases; new IDs cannot shadow old entries.

## 8. Migration and release policy

- Inventory and back up the three existing local structures: built-in entries, custom entries and suggestion JSONL. Do not delete or rewrite source history.
- Dry-run migration emits counts, conflicts, unsupported records and mappings. Unknown legacy entries stay private/local and unreviewed.
- Preserve old API response fields for current clients; additive capability/version fields announce new behavior.
- Migrate with a version marker and idempotency key; repeat yields the same mapping. Corrupt rows are quarantined with line IDs, never dropped silently.
- Snapshot publication uses compare-and-swap on catalog revision, temp write + atomic replace, event ID and rebuildable index. Crash before commit leaves previous snapshot usable.
- Rollback changes recommendation pointers and publishes a compensating event. It never deletes project files or silently downgrades installed software.
- Release flags default off for new bindings, community intake and privileged review. Read-only browsing may be enabled independently.
- No background scanner, update poller, provider account, site deployment or registry submission is created by this document.

Review cadence is an eventual configurable policy: executable advisories/check freshness daily where a source is configured; text metadata every 30 days; faster on incidents/permission drift. No job is active until an authorized operator enables it with limits.

## 9. Success and operating measures

Measure task success, not catalog size: search-to-useful-open; time to first useful item; saved-to-applied conversion; successful verified project outcome; submission decision time; duplicate rate; reopened/revoked recommendations; stale check coverage; curator effort per accepted item. Use explicit user feedback rather than inferring correctness from clicks.

Guide cost includes context, model and retry effort. Record whether cost is measured, estimated or unknown; subscription use is not silently converted to currency. Pilot compares deterministic search with optional hybrid retrieval on identical judged queries and the same access filters. Record relevance, latency and total resource usage. No claimed savings before measurements.

Do not send private search queries or project identifiers to public telemetry. Operational logs use bounded IDs/outcome codes; content logging is opt-in and redacted.

## 10. Source and decision record

Preserved local inputs: .business/00 Vabes — продукт с корня.md; .business/Методика, сообщество и MCP — продуктовый план.md; .business/Референс Ruflo и куратор библиотеки — 04.11.md; .business/Общее хранилище архитекторов и знаний — статус и путь.md; Obsidian/10 Продукт/Школа Софы — знания, навыки и проверяемый каталог.md; modules listed above.

Primary external references checked 2026-11-10:
- [GitHub secure use](https://docs.github.com/en/actions/reference/security/secure-use): least privilege and immutable pinning guidance inform review policy.
- [GitHub dependency review](https://docs.github.com/en/code-security/concepts/supply-chain-security/dependency-review): dependency changes include transitive lockfile changes; supported coverage is not universal.
- [GitHub artifact attestations](https://docs.github.com/en/actions/how-tos/secure-your-work/use-artifact-attestations/use-artifact-attestations): provenance evidence is distinct from behavioral security.
- [MCP security guidance](https://modelcontextprotocol.io/docs/2026-07-28/tutorials/security/security_best_practices): token audience, SSRF and local-server compromise inform adapter boundaries.
- [MCP tool annotations](https://blog.modelcontextprotocol.io/posts/2026-03-16-tool-annotations/): annotations are hints, not enforcement.

Specific limits, review roles, schemas and release gates in this package are proposed Vabes policy, not quotations from these sources. Recheck relevant upstream guidance when implementing changed protocol/tool versions.

## 11. Semi-online discovery and routine autonomy

Owner scenario: "I want a flower-sales app." The guide searches internal materials and public GitHub/web, proposes compatible approaches even when the internal catalog is empty, and records reuse before new implementation. It filters by known engine/framework/version; one useful clarification is enough when the stack is unknown.

External results are separate unreviewed candidates, not trusted catalog matches. Worthwhile public discoveries create deduplicated candidate records automatically, with exact source/observation/version where known. Routine metadata/factual checks run within a previously approved policy and budget without repeated owner prompts. Private queries/code are excluded from shared candidate records and external sends unless explicitly permitted.

Human publication is the initial default. Optional policy-based publication applies only to low-risk source-link metadata after objective checks; it cannot approve executables, new permissions or unclear rights. The policy has quotas, expiry, kill switch, audit and rollback. See 02 and 04. No such automation is activated by this draft.

Discovery is async/cancellable and handles provider partial failure, GitHub authentication/quota, privacy and bounded caching. Usefulness, compatibility and security evidence remain distinct; stars are not safety. Capacity is a measured storage/resource budget, not a guessed RAM requirement; see 01 and 03.

## 12. Discovery persistence adjunct

ExternalCandidate is private editorial state, not Entry: {candidateId, canonicalSourceKey, sourceKind:web|github, sourceUrl, upstreamRepositoryId?, observedRevision?, revisionAlgorithm?, observedAt, proposedType, genericUse, usefulnessRationale, compatibilityClaims[], checksMissing[], status:new|duplicate|triage|review|rejected|promoted, duplicateOf?, submissionId?, observationIds[]}. Automatic intake strips user/project identity and confidential query text; a private external result never enters this shared table. Admission is idempotent on canonical source+path+revision, not title. Promote links to a real Entry/Version after applicable gates; it does not mutate the candidate into proof.

DiscoveryJob: {jobId, principalId, queryDigest, queryPrivateRef?, providers[], filters, consentRef?, policyVersion, maxRequests, deadlineAt, state, providerStates[], resultRefs[], cursor, createdAt, finishedAt?}. Raw private query is not an audit-log field. Each provider call checks current consent/budget/cancellation. User deletion clears personal query refs without erasing nonprivate security/audit outcomes.

Approved information-publication policy: {policyId, revision, approvedBy, enabled, expiresAt, allowedTypes, referenceOnly:true, requiredCheckIds, maxPerDay, allowedSourceHosts, noPrivateData:true, noExecutableDistribution:true, auditSampleRate, killSwitch}. Changes invalidate cached eligibility. A model proposal cannot create/enable this policy. These fields supplement 01 rather than expanding public catalog output.
