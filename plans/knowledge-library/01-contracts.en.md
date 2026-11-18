# Knowledge Library — contracts and access

Draft 0.1.0, 2026-11-10. Pending owner UX choice; not execution authority.
Parent: [main specification](../knowledge-library-curation-1110.en.md).

## 1. Identifier and validation rules

All JSON uses schemaVersion: 1. Reject unknown mutation fields; read clients tolerate additive response fields. Reject prototype-related keys, NaN/Infinity, invalid UTF-8, control characters in names, duplicated keys in signed input and oversized bodies. Store timestamps as UTC RFC3339; numeric times in milliseconds, storage in bytes. Null means unknown, not zero.

entryId: stable lowercase slug, 2–80 characters, [a-z0-9][a-z0-9-]*. Preserve vabes-business-obsidian-method and vabes-mcp-server. Aliases resolve to one ID; aliases cannot shadow IDs.
versionId: opaque UUID. versionLabel: upstream release or editorial semver, max 80 characters; labels are not security identity.
digest: lowercase sha256:<64 hex> of canonical manifest/content. Repository revision: full object ID plus hash algorithm; store display tag separately. Git SHA alone is not a malware guarantee.
Entity IDs are server-generated. Never accept filesystem destinations from public request bodies. Resolve allowed relative paths with realpath checks against approved roots, including junction/symlink handling.

Localized title: required ru, optional en, 3–120 characters. Summary <=500; body <=200,000 UTF-8 bytes; tag <=40; <=24 tags; URL <=2,048. Inline SVG/HTML/scripts are not accepted as trusted presentation. Render sanitized Markdown or plain text. Mutation body cap 256 KiB; submission cap 32 KiB; query <=300 characters. Binary upload is disabled in initial intake.

## 2. Entity model

Entry is identity/discovery metadata. Version is immutable publishable content and requirements. Reviews belong to a digest. Publication is a separately authorized pointer/event. Submission is private editorial input. ProjectBinding and SavedItem belong to the user/project store. Collection is a versioned ordered list, not a copy of its members.

### Entry

Required fields:
- entryId, schemaVersion, canonicalSlug, title{ru,en?}, summary{ru,en?}.
- primaryType enum: methodology|guide|prompt|skill|repository|code-library|starter|stack|snippet|plugin|mcp-server|tool|short-video|lesson|test|example|checklist|reference.
- shelfIds: nonempty unique subset of start|code|agents|quality|learning; primaryShelf is one member.
- facets: tags[], languages[], level beginner|intermediate|advanced|mixed, topics[], engines[], frameworks[].
- authors[] {displayName, role author|maintainer|translator, sourceUrl?}; attributionText.
- visibility: public|organization|private. private entries never enter public snapshot.
- origin: owner|community|upstream; canonicalSourceId; aliasIds[].
- currentPublishedVersionId nullable; recommendedVersionId nullable; createdAt; updatedAt; revision integer.
- availability: reference-only|readable|downloadable|bindable. Installation capability is derived separately from reviewed adapters and compatibility.

Fields such as trust score, stars and licenseActive MUST NOT directly decide recommendation. If popularity is shown, include provider and observation time and keep it outside quality evidence.

### Immutable Version

Required structure; optional blocks apply only to corresponding content:
~~~json
{
  "schemaVersion": 1,
  "entryId": "fixture-example",
  "versionId": "00000000-0000-4000-8000-000000000001",
  "versionLabel": "fixture-1",
  "digest": "sha256:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
  "createdAt": "2026-11-10T00:00:00Z",
  "contentMode": "text",
  "source": {
    "kind": "repository",
    "url": "https://example.invalid/repository",
    "revision": null,
    "revisionAlgorithm": null,
    "path": null,
    "retrievedAt": null
  },
  "artifact": {
    "manifestDigest": null,
    "bytes": null,
    "downloadRef": null,
    "fileCount": null
  },
  "license": {
    "expression": null,
    "sourceUrl": null,
    "verifiedAt": null,
    "redistribution": "unknown",
    "conditions": [],
    "attribution": [],
    "exceptions": []
  },
  "dependencies": [],
  "compatibility": [],
  "permissions": {
    "filesRead": [],
    "filesWrite": [],
    "networkHosts": [],
    "processes": [],
    "secretsRequired": [],
    "externalData": []
  },
  "cost": {
    "access": "unknown",
    "providerCalls": "unknown",
    "estimate": null,
    "currency": null,
    "basis": null,
    "checkedAt": null
  },
  "context": {
    "summaryChars": 0,
    "bodyChars": 0,
    "tokenEstimate": null,
    "tokenizer": null,
    "alwaysOnTokens": 0,
    "hooks": [],
    "postinstallScripts": [],
    "disableCommand": "",
    "recommendedSections": [],
    "maxDefaultChars": 8000
  },
  "instructions": {
    "purpose": "Synthetic schema fixture; never publish",
    "prerequisites": [],
    "steps": [],
    "expectedResult": "",
    "limitations": [],
    "rollback": ""
  }
}
~~~

The example is a schema fixture, not a real catalogue item or evidence. A publish candidate needs real source/digest and all applicable completeness gates.

contentMode: reference|text|template|executable|media. Review can raise mode/risk if content hides scripts; author metadata cannot downgrade actual risk.
source includes upstreamRepositoryId/ownerId when available to detect transfer; source URLs are public sanitized URLs, never credentials.
artifact manifest enumerates relative files, byte sizes, digests and media types; rejects traversal, symlinks escaping root, archive bombs and executable masquerading. Version digest covers content, permissions, dependency locks and instructions.
dependencies[]: {kind: package|catalog|runtime|service, name, versionRange?, resolvedVersion?, digest?, required:boolean, purpose, license?, cost?, permissionDelta?}. All executable dependencies need a resolved lock or explicit unresolved block. Detect dependency cycles and revoked transitive catalog items.
compatibility[]: {product, client?, engine?, framework?, os, architecture?, versionRange, testedVersions[], result:pass|fail|not-run|unknown, evidenceId?, checkedAt?}. Range claims require evidence or an explicitly untested label; one passing version does not prove an entire range.
license.redistribution: allowed|restricted|unknown|prohibited. `license.conditions[]` records verified usage restrictions as well as redistribution, including team size, commercial use, educational institutions, attribution and paid-service dependencies where relevant. Record source URL, applicable pinned version and verification date; never infer a current product's conditions from a generic SPDX name. Unknown or conflicting rights prevent redistribution, not necessarily a source-link-only listing. Each copied path/asset/dependency has its own rights record where different. Author attribution and submitter credit are separate.
permissions declare scopes and purpose, not secret values. MCP block includes transport, serverVersion, protocolVersion, toolManifestDigest, tool capabilities, auth model, local/remote boundaries and per-tool effects.
cost.estimate may describe min/max with unit, provider and dated assumptions. Free catalog access cannot imply free external API usage.
`context.tokenEstimate` is not a complete session-cost assessment. `alwaysOnTokens` records nonnegative estimated tokens loaded on every session; `hooks[]` records each event and frequency (for example `prompt`/`every-request`); `postinstallScripts[]` lists exact commands or an empty list; `disableCommand` is a one-line undo instruction. Any hook run on every prompt makes `session_cost` high in the bounded repository catalog. Missing hook frequency or unreviewed postinstall behavior blocks a low-cost claim.
For a learner-safe projection, `kid_safe: yes` is only valid after **all** checks have evidence: no account, sign-up, email or social profile required by the material or its services; no learner personal data collected, sent or stored and no analytics/tracking; no mandatory third-party service gate (including connector/MCP/referral); no ads, referral links or monetization hooks; no stranger chat/community; and a human review of age-appropriateness. Unknown is `no`, not a provisional `yes`. The bounded repository contract is `plans/library-approved-catalog-1110.en.md`.
media: {durationMs, language, transcriptRef?, captionsRef?, chapters[], sourceTimecodes[], embedPermission, reusePermission, imageAudioRights[]}. Store link metadata when rights do not allow copying media.
snippet/test/example: {language, runtimeVersions[], inputs, expectedOutputs, setup, cleanup, sideEffects, fixtureRefs[]}. No automatic execution on open/copy.

### ReviewReport

{reviewId, entryId, versionId, digest, reviewKind, policyVersion, actorId, actorType, startedAt, finishedAt, result, checks[], limitations[], evidenceRefs[], expiresAt?, supersedes?}.
reviewKind: triage|factual|editorial|static-security|dependency|dynamic|compatibility|license.
result: pass|fail|needs-review|not-run|inconclusive.
checks[]: {checkId, toolName?, toolVersion?, definitionsDate?, status, scope, findings[], evidenceDigest?}.
Findings include severity, affected path/claim, reproducible basis, proposed correction and disposition. A model statement is an analysis finding; it cannot impersonate a scanner report.
PublicReviewSummary is allowlisted and redacted; raw process output is private quarantine data.

### Submission and decision

Submission {submissionId, principalId, organizationId?, revision, submittedAt, updatedAt, kind:new|update|correction|report, sourceUrl?, proposedType, title, summary, suggestedUse, attribution, rightsStatement, authorRelationship, contactRef?, visibilityPreference, targetEntryId?, status, duplicateOf?, moderationFlags[], evidenceRefs[]}.
status: submitted|triage|needs-info|in-review|approved|rejected|withdrawn|published.
Submission revisions are immutable; accepting added text creates a new revision. Reviewing revision 1 cannot approve revision 2. Public status never exposes contactRef or moderator notes.

Decision {decisionId, submissionId?, entryId, versionId, digest, action, rationale, reviewIds[], actorId, at, policyVersion}. Publication uses a human or dedicated enabled reference-policy principal, always the exact reviewed digest. Reject reasons are specific, sanitized and actionable. Appeal creates a linked event; history is not edited.

### Publication, SavedItem, ProjectBinding and Collection

Publication {publicationId, entryId, versionId, digest, state:published|superseded|revoked|archived, catalogRevision, decisionId, actorId, at, reason?, replacementVersionId?}.
Quarantine is candidate storage, not a publication state accessible in ordinary recommendations.
SavedItem {principalId, entryId? , versionId?, externalCandidateId?, savedAt, notesPrivate?}. External candidates are visibly unreviewed and distinct from catalog publications.
ProjectBinding {bindingId, projectId, moduleIds[], entryId, versionId, digest, sections[], mode:link|copy-template|context, createdBy, createdAt, sourcePolicyVersion, approvedPermissionSet, appliedFiles[], previousBindingId?, state:active|disabled|update-available|revoked}.
Binding is a project-local record. It cannot confer file-write or network permission. A copy uses preflight hashes and refuses changed destinations.
Collection {collectionId, versionId, title, goal, audience, orderedItems:[{entryId,versionId,step,purpose,optional}], completionCriterion, estimatedDuration?, rights, visibility, reviewIds}. Revoked required members degrade the collection and disable recommendation until repaired.

## 3. Storage, snapshots and capacity

Proposed logical layout under the designated library store, not an arbitrary project path:
catalog/entries/<id>.json; catalog/versions/<versionId>/manifest.json; catalog/publications.jsonl;
review/reports/<reviewId>.json; review/events.jsonl; submissions/<id>/revisions/<n>.json;
quarantine/<jobId>/; snapshots/<revision>/catalog.json; index/<revision>/;
user/<principal>/saved.json; project bindings stay in each authorized project.

Do not deploy this layout in the documentation task. Configurable roots must be approved and validated. Preserve legacy stack-library-suggestions.jsonl and stack-library-custom.json as import inputs.

Snapshot envelope: {schemaVersion,catalogRevision,generatedAt,entries,versions,collections,revocations,digest,signature?}. Export content has explicit bytes/digest limits. Signed distribution uses a trusted publisher-key configuration and versioned verification policy; a signature proves origin/integrity, not harmlessness. Until signature trust is configured, remote imports are unverified references and cannot auto-supply executable artifacts.

Atomic snapshot publication writes the complete generation, verifies internal references/digests, then advances one pointer under lock/CAS. Readers see old or new, never half a generation. Index generation matches catalogRevision; stale index is visible and can fall back to deterministic metadata search. Backups contain the canonical store; indexes are regenerable.

Capacity is estimated, not guessed from RAM:
storage = metadata + text + retained artifact bytes + media + indexes + reports + snapshots/backups.
Illustration: 10,000 items × 50 kB decimal text = 500 MB text only. It excludes binaries, video, index overhead, previous versions and backups; it does not imply 500 MB required RAM. Measure peak process RSS, working set and search latency separately.

Defaults proposed for pilot: 1 GiB managed text/artifact cache; 256 MiB preview cache; media links only; no automatic repository mirrors. Retain current/referenced versions; old unreferenced cached artifacts LRU-evictable after 30 days. Quarantine job workspace expires after 7 days unless incident/legal retention is explicitly set; retain compact redacted findings and digests. Operator may lower quotas. Never evict source project files or installed bindings. Budget preflight estimates download + decompression + temp + retained bytes; insufficient space yields paused-capacity, not partial accepted artifact.

Submissions/contact retention: private contact kept only for active review and 90 days after closure by default, configurable for applicable policy; audit retains IDs and decisions without raw contact. Public credited attribution persists while authorized; withdrawal updates display without falsifying provenance history. Security incident evidence requires its own restricted retention decision.

## 4. Authorization

Authentication, commercial entitlement, role, item visibility and project permission are separate checks.

| Principal | Read published | Save/bind | Submit/own status | Review | Global publish/revoke |
| --- | --- | --- | --- | --- | --- |
| Anonymous | Public projection | No account writes | No initial anonymous intake | No | No |
| Customer | Entitled projection | Own saves; allowed project only | Yes, bounded | No | No |
| Local owner with ownerPublish | As customer | As customer | May create local custom material | No automatic role | No |
| Curator service | Assigned candidate scope | No user bindings | Triage/status within job | Evidence/recommendation only | No |
| Factual/editorial reviewer | Assigned scope | No incidental project access | Review status | Applicable review | No |
| Security reviewer | Assigned artifact scope | No normal-host install | Security decisions | Security review | No |
| Publisher (human; limited policy principal for references) | Organization catalog | No incidental project access | Decisions | Can inspect reports | Yes, gated |
| Operator | Infrastructure metadata | No implied content access | No implied moderation | Runner/config operations | Emergency quarantine under explicit policy only |

Creator/submitter cannot approve their own candidate. Executable publication needs security reviewer identity distinct from submitter and publisher; publisher human. Reference-only automation requires the separate enabled policy in 02/04; the curator cannot self-publish. For other text, separate reviewer/publisher from author at minimum; roles may be combined by one non-author where staffing is limited, with attribution in audit.

Local legacy publish additionally checks existing licenseActive/ownerPublish. Never remove this gate. Global publish requires catalog.publisher regardless of subscription. Expired content entitlement must not delete local files or conceal revocation notices.

## 5. API contracts

Routes below are proposed relative to a catalog service; no public hostname or deployment is authorized. Local app adapter may expose /api/library/v1/* with existing loopback token/origin checks. Remote service uses its own authenticated scopes; never reuse local page token on the web.

All mutation responses include requestId, eventId and revision. Idempotency-Key required for submit, binding apply, review jobs, publish, revoke and rollback; repeat same payload returns original result, different payload => 409 idempotency-conflict. If-Match required for transitions/publication; stale => 409 revision-conflict. No caller-supplied path resolution.

| Method and route | Input / result | Access and effects |
| --- | --- | --- |
| GET /v1/catalog | cursor,limit<=50,revision? -> public snapshot page/capabilities | Visibility-filtered; no local/private fields. |
| GET /v1/entries/{id} | version? -> entry,version,reviewSummary,allowedActions | Revoked ID returns tombstone/alternatives, not silent 404. |
| GET /v1/entries/{id}/versions | cursor -> exact versions/diffs/check statuses | Only permitted versions. |
| POST /v1/search | query,filters,limit<=20 -> results,facets,revision,timing,coverage | Internal deterministic search; no external effect. |
| POST /v1/discovery/jobs | query,stackFilters,providers,consentRef? -> jobId | Explicit external-search request, bounded provider calls. |
| GET /v1/discovery/jobs/{id} | afterCursor? -> partial results/provider statuses | Own job only; no raw tokens or hidden source data. |
| POST /v1/discovery/jobs/{id}/cancel | requestId -> cancellation state | Stops new calls; marks in-flight outcome correctly. |
| POST /v1/submissions | bounded fields -> id,status,revision | Authenticated contributor; no fetch/execute inline. |
| GET /v1/submissions?mine=true | cursor -> own statuses | Staff filters require review role. |
| PATCH /v1/submissions/{id} | fields,expectedRevision -> new revision | Owner while editable; no modification of reviewed version. |
| POST /v1/submissions/{id}/withdraw | reason -> event | Owner; published removal becomes editorial request. |
| POST /v1/saved | entry/version or external candidate -> savedId | Own store only, no installation. |
| DELETE /v1/saved/{id} | -> removed bookmark | Own bookmark only. |
| POST /v1/bindings/preview | projectId,moduleIds,entryId,versionId,mode -> changeSet | Project ACL; read-only diff + requirements. |
| POST /v1/bindings/apply | previewId,changeSetDigest,requestId -> binding | Revalidate ACL/current source/destination hashes; no execute. |
| POST /v1/context/preview | bindingIds,query?,maxChars<=20000,tokenBudget? -> manifest/excerpts | Project ACL; only selected sections, no external send. |
| POST /v1/review/jobs | candidate revision,digest,profile,budget -> job | Staff policy; enqueue only authorized profile. |
| POST /v1/review/decisions | exact digest,reviewIds,action,rationale -> decision | Applicable reviewer; cannot self-approve. |
| POST /v1/publications | decisionId,versionId,digest,expectedRevision,policyId? -> publication | Human or eligible reference-policy publisher; valid gates, entitlement independent. |
| POST /v1/publications/{id}/revoke | reason,severity,replacement? -> tombstone/event | Authorized publisher/emergency role. |
| POST /v1/publications/rollback | previousVersionId,reason -> compensating event | Recheck previous version not revoked; no client reinstall. |

Search filters include types[],shelves[],language,level,engine,framework,engineVersion,client,os,permissionProfile,costClass,reviewScope. Match unknown compatibility as unknown, never silently compatible.

Search hit: {entryId,versionId,title,excerpt,reasonCodes,matchedFields,compatibility,resultSource:catalog,reviewSummary,citation,score?}. External hit has resultSource:web|github, externalCandidateId, url, upstreamRevision?, observedAt, label:unreviewed; it has no catalog verified badge or fabricated entryId.

Errors use {ok:false,error:{code,messageKey,field?,retryable,retryAfterMs?,detailsSafe?},requestId}. Codes: invalid-input 400; unauthenticated 401; forbidden/entitlement-required 403; not-found 404; conflict 409; incompatible/unreviewed/revoked 422; rate-limit 429; provider-unavailable 503; timeout 504. Never expose stacks, host paths, private existence or provider credentials. GET of an inaccessible private ID returns the same 404 as absent. Revoked public entries may return 200 tombstone; artifact fetch returns 410 revoked.

Provider status is success|running|cancelled|rate-limited|timeout|unavailable|auth-required|partial; results remain usable when another provider fails. Guide responses use source citations and check visibility at read time, not only at indexing time.
