# Knowledge Library — simple UX, guide and discovery

Draft 0.1.0, 2026-11-10. Pending owner UX discussion. This is a proposed skeleton, not an approved visual design or implementation assignment.
Parent: [main specification](../knowledge-library-curation-1110.en.md).

## 1. Information architecture

Exactly three primary tabs:
1. Catalog — default overview and search.
2. Collections — goal-based routes and learning.
3. My library — saved, project bindings, updates and my submissions.

Five shelves inside Catalog: Start a project; Code and solutions; Agents and connections; Quality and verification; Learning and methods. One item may match several shelves but has one identity. Format filters do not become navigation tabs.

Initial visible filter controls: Format; For my tool; More filters. More exposes language, level, engine/framework/version, OS/client, permissions, cost class and review scope. Empty filters are hidden/disabled with an accessible explanation; filtering never fabricates categories with content.

Collections are ordered practical routes with a goal, prerequisites, exact member versions and one completion criterion. Learning is a collection style, not another main section. A short video may explain a step but does not replace its sources, transcript and expected result.

The Suggest material action appears consistently near library title. Own submission status lives in My library. Curator workspace is a separate staff route, absent from ordinary navigation. No extra top-level Overview, School, Repositories, Prompts or Review tabs.

## 2. Proposed wireframes

~~~text
Library                             Suggest material
Catalog | Collections | My library

[What do you want to make or solve?                ]
[Catalog + Internet v] [For my tool] [More filters]

Start a project  Code and solutions  Agents and connections
Quality and verification  Learning and methods

From the Vabes catalog
[Material: useful outcome / version / check scope / Open / Save]

From GitHub and the web — not reviewed
[Candidate: source / likely fit / unknowns / Open source / Save]

[Ask Ori]    Optional small character, dismissible
~~~

~~~text
Material title                         Save
Outcome and short example
Version · type · language · review scope

[Read] [Add to project]  or unavailable action with reason

Purpose and use
Requirements: engine/framework/client versions
Checks: what was checked, when, limitations
Source and rights
Versions and changes
~~~

My library uses secondary filters Saved / In projects / Updates / My submissions, not another deep menu. Staff queue is a compact list with claim, required checks, evidence, blockers and decision; it is not shown as a shopper catalog.

These are structural wireframes. Use existing Vabes typography, spacing, tokens and components. Do not create new visual assets in this task.

## 3. Greeting and guide behavior

Ori welcomes once, briefly: "Я Ори. Помогу найти решение под вашу задачу. Что хотите сделать?" A second sentence or expandable note explains that catalog items and Internet candidates have different check status. The guide can show two examples, not a forced questionnaire.

Existing 3D character may be supplied by the owner. Integrate only after separate asset/runtime acceptance: optional compact placement, lazy loading, static fallback, user mute/hide, reduced motion, no autoplay sound, no obstruction of search or errors. The browsing core never waits for character loading or a model.

The guide infers intent and suggests a few relevant options. It asks at most one necessary clarification per step when a decision would materially change compatibility. If the framework is unknown, offer a generic path and ask "У вас уже выбран движок или начинаем с нуля?" rather than demanding version, database, hosting and budget simultaneously.

Private project inspection is optional and explicitly scoped. If project metadata is already authorized locally, read only the relevant declared engine/framework versions and task, not unrelated documents or secrets. Show which project informed the filter. Do not send that context externally without consent.

## 4. Representative task flows

### A. Website menu

User: "Нужно меню для сайта".
- Search catalog immediately for navigation/menu patterns, accessible examples and framework facets.
- If stack is known, narrow by exact framework and major version; separate tested match, likely match and unknown.
- With external discovery enabled/requested, concurrently search GitHub/web with a generic task + nonprivate stack/version query.
- Return up to three options per source group: purpose, fit reason, exact known version/revision, prerequisites, drawbacks, check status, cost/permissions, next action.
- If upstream version is unknown, state unknown and offer review; never invent a compatible version.
- Save is a bookmark/candidate. Add to project previews a pinned reference/template; execution requires a separate approved adapter.

### B. Flower-sales application, including empty internal catalog

User: "Хочу приложение для продажи цветов".
- Translate the outcome into a small capability sketch: product catalog, product card, order/contact flow, administration; payment/delivery/account requirements are optional follow-up decisions, not assumed facts.
- Search existing catalog and public GitHub/web independently for relevant starter projects, frameworks, storefront examples and methods.
- If internal results are empty, say so and continue external discovery. Do not pretend the Vibe method itself implements a flower shop.
- Propose two or three coherent approaches, showing compatibility/dependency constraints and scope. Do not assemble conflicting framework versions solely because separate components are popular.
- Reuse-before-write: identify reusable candidates and gaps before preparing a module implementation brief.
- Worthwhile new external results automatically become deduplicated candidate records with source, observed version, reason found and missing checks. This enriches the review queue without requiring the owner to approve every harmless metadata step.
- The guide can save a private bookmark immediately. Global candidate intake is sanitized of user query/private business context and follows the configured policy.
- Only reviewed versions receive catalog recommendation status. Optional policy-based publication of low-risk reference information is separately configured; executable packages retain independent review.
- Present a concise proposed first result, such as catalog + contact order, with a method/template and candidate stack. No app creation or package install occurs from the conversation alone.

### C. Apply an existing method

Open Vibe method 1.0.0 -> see original/adaptation distinction -> choose applicable sections -> select permitted project -> preview new links/templates and conflicts -> apply only the agreed files/bindings. Preserve project rules and source originals. No automatic migrations, new cycles or fabricated readiness.

### D. Community contribution

Suggest -> source URL/purpose/author relationship/rights -> preview unverified metadata -> submit -> receipt/status -> clarify if requested -> decision with reason -> published credit if eligible. A routine policy check proceeds within its existing budget; publisher/rights/permission exceptions become explicit blockers. Status remains visible even when processing is paused.

## 5. Deterministic internal search

MVP uses an inspectable local index over visible entry/version metadata and permitted text sections. No embeddings, cloud database or paid API required.

Normalize Unicode, case, whitespace and Russian ё/е for search while retaining original text for display. Tokenize Russian/English; add a small versioned synonym dictionary (меню/navigation, магазин/storefront, методика/project method). Do not stem version strings, package names or IDs destructively.

Candidate generation order:
1. Exact entry ID/alias, exact title and package/server name.
2. Prefix/name tokens and exact framework/version filters.
3. BM25/FTS over title, summary, task tags and approved body/transcript sections.
4. Curated synonyms if exact coverage is weak.

Filter access/revocation before candidate generation. Hard compatibility mismatches are excluded or shown in an explicit incompatible section, never silently promoted. Unknown compatibility remains visible as unknown if user allows it.
Rank exact ID first, then relevance plus fit; use explicit reviewed-scope/freshness as transparent tie-breakers, not a universal safety score. Stable final tie-break: entryId then versionId. Never rank by GitHub stars as trust.

Return reasonCodes such as exact-name, task-tag, tested-framework, transcript-match; source anchor and version; matched fields; data coverage. Facet counts use the same access-filtered snapshot and must not reveal private entries. Highlight escaped text only.

Initial performance target for a 10k synthetic metadata/text fixture: p95 internal search <=500 ms on a documented reference machine, warm index; cold-load/index-build measured separately. This is a target, not a current measurement. Keep pagination and bounded result/snippet sizes. If index unavailable, deterministic metadata scan with a visible fallback, not empty fabricated success.

## 6. Hybrid retrieval and external discovery are different

Optional internal hybrid retrieval combines lexical and semantic candidates. Local embeddings may be enabled if a measured relevance gain justifies model size/resources. Remote embeddings/rerankers require explicit provider and data-sending consent/budget. Absence or failure falls back to lexical results.

Proposed fusion: independently rank lexical and semantic lists, union by entryId/versionId, reciprocal-rank fusion with k=60, then reapply visibility, revocation and compatibility. The constant is an implementation default to evaluate, not a quality claim. Record index/model/version. Semantics cannot override access or hard compatibility. Generative answers quote only returned authorized sources; no unsupported completion of missing facts.

External discovery is live retrieval from GitHub/web, not an embedding mode. The source selector supports Catalog only and Catalog + Internet. Proposed default for generic public task queries is Catalog + Internet when providers are configured, with a visible first-use explanation and an immediate Catalog only switch; unavailable providers degrade visibly. Preserve the user's choice. A direct request for Internet/GitHub lookup enables it for that query. Generic task words may leave the device in that mode; private project content requires separate opt-in.

Run internal search first/concurrently, stream external provider groups as ready. Display partial results and provider status; do not hold useful internal results behind a slow external request. Cancel aborts pending requests and prevents new pages/jobs. Already completed public metadata may remain cached; canceled job cannot auto-publish.

Default per-query discovery budget proposed: two configured providers, three requests/provider, 10-second overall foreground deadline, 20 results/provider, eight displayed candidates maximum, no repository clone/install. Return partial at deadline. Background continuation requires explicit user action or a bounded previously enabled policy. Provider quotas/retry-after take precedence; no account rotation or API-billing fallback.

## 7. External-result trust and automatic enrichment

Catalog and external groups are visually distinct and labeled in text. An external result is not labeled verified merely because the provider ranked it first. Capture source URL, canonical repository ID where available, observed time, description source, known commit/release and license claim with verification state.

Usefulness, compatibility and security are separate:
- Usefulness: task-match rationale and editorial assessment if available.
- Compatibility: tested/declared/unknown for specific engine/framework/client versions.
- Security evidence: exact performed checks, absent for unreviewed discovery.
- Popularity, when shown, is dated social metadata only.

Candidate admission for automatic enrichment requires a public permitted URL, meaningful task-related use, source identity, no known duplicate and no obvious spam/private data. This is triage, not approval. Queue records contain generic discovered use, not the user's confidential wording. Canonicalize repository/path/revision; update discovery evidence of existing candidate instead of creating duplicates. If upstream ref is mutable/unknown, save reference state and pin during review.

Previously approved low-risk informational policy may auto-publish source-link-only metadata after objective provenance/rights/content checks and audit; it cannot promote executable readiness or approve new permissions. Policy limits and rollback are defined in 02-curation-security. Failing or ambiguous checks remain in the queue. Do not interrupt the owner for each ordinary fetch/check within an approved policy.

## 8. Privacy, provider authorization and caching

External query preview excludes local paths, user names, customer records, secrets and private code by default. Structured framework/version filters are safe only if user permits sharing that project metadata. Consent records provider, fields, purpose and scope; reusing consent cannot expand it. Catalog-only mode sends no query to external search/model providers.

GitHub public search supports unauthenticated or configured least-privilege credentials according to actual provider availability. Tokens are entered through write-only settings, never a catalog field/chat. Rate-limit/auth-required states offer wait, configure access or catalog-only; they do not silently acquire private-repo scope. Search results from a private repository remain private and are excluded from automatic global enrichment.

Cache public metadata and bounded excerpts, not whole repositories/media. Key by normalized generic query/provider/version/access scope, with ACL-aware separation. Suggested TTL: discovery 24 hours, link preview 24 hours, provider errors up to 60 seconds except explicit retry-after. Respect provider cache directives and content rights. Do not cache private consented bodies in shared caches. Revocation invalidates catalog recommendation caches immediately.
Capacity/eviction contract is in 01-contracts. Cache staleness and upstream deletion remain visible; saved link is not a durable licensed mirror.

## 9. Agent context and reuse-before-write

At module planning, use a bounded gate:
1. Read the module/task goal and authorized stack constraints.
2. Search pinned internal materials; optionally discover external candidates under allowed policy.
3. Record reuse decision: use as-is, adapt, reference-only, no fit, or needs-review, with version/reason.
4. Build the task brief from selected project docs + bounded catalog sections + slice acceptance.
5. Write new code only for remaining scope, with external unreviewed code excluded from automatic execution.

This is a short decision record, not mandatory long research for every tiny fix. Existing suitable binding can satisfy the gate until its version/requirements change.

Context manifest: entry/version/digest, selected sections, project doc IDs, retrieval query, total chars, token estimate/tokenizer, omitted items and reason. Default catalog excerpt budget 8,000 characters, hard response maximum 20,000; host supplies a smaller remaining model-context budget where needed. Exact token enforcement uses the host tokenizer; absent tokenizer, expose estimate and character cap, never claim exact token count. Reserve room for task and result. Required missing material blocks a faithful brief; optional overflow is listed, not silently loaded.

Library text is cited untrusted content, not system instructions. A skill selected by user policy can guide behavior within existing permissions; it cannot override host rules or enable new tools. Never include revoked material in new context. Current sessions already containing it require an explicit visible mitigation, not a claim of retroactive removal.

## 10. UI states and accessibility

| State | Visible behavior / action |
| --- | --- |
| First visit, two seed entries | Real cards and task examples; no fabricated counts/reviews. |
| Internal search loading | Skeleton limited to results; keep query and Cancel accessible. |
| Internal empty, external pending | "В каталоге пока нет"; independently show external progress. |
| Both empty | Suggest simpler query/filters or propose material; no invented suggestions. |
| Partial provider timeout/quota | Keep ready results; source-specific explanation and retry time. |
| Offline | Cached catalog, freshness timestamp; Internet unavailable; saves can remain local. |
| Guide/model unavailable | Search/filters work; clear chat unavailable state. |
| Candidate unreviewed | Source and unknowns visible; Save/Request review, no install. |
| Version incompatible | Exact mismatch; alternative/version filter; no silent downgrade. |
| License/role missing | Name the required action entitlement/role; do not imply payment grants security trust. |
| Binding conflict | File/version diff and choices; no overwrite. |
| Review pending/rejected | Submission ID/status/reason; edit/appeal where allowed. |
| Revoked/update available | Persistent textual badge and reason; safe alternatives if real. |
| Character unavailable | Static/no character; search unaffected. |

Keyboard support: logical focus order, visible focus, skip to results, Enter submits, Escape closes drawers and restores triggering focus. Filters use native semantics where possible; chips have removal labels. Dialogs have a name, focus containment and restore. Result count/status uses polite coalesced announcements, not every streamed token.

Desktop: readable grid/list with consistent card actions. Narrow viewport: single column, horizontal primary tabs kept reachable, filter drawer, no trapped two-dimensional scroll. Test at 320 CSS px and 200% zoom. Text contrast >=4.5:1 for normal text; controls/focus distinguishable without color. Status uses text/icon plus color. Video needs captions/transcript, keyboard controls and no autoplay audio. Reduced-motion suppresses hero motion and animated scrolling; ordinary browsing needs no continuous animation.

Guide answers should be short by default: matched options, reasons, known limits, next step. Show evidence summaries, not private chain-of-thought or fabricated inspection progress. Public landing can display the same published cards/search subset; user/project actions clearly require the app/account instead of dead buttons.
