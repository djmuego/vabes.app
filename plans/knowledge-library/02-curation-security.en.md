# Knowledge Library — curator, quality and security

Draft 0.1.0, 2026-11-10. Pending owner UX choice. Procedures are a proposed future policy; this task performs no scans, installations, live calls or agent activation.
Parent: [main specification](../knowledge-library-curation-1110.en.md).

## 1. Separate responsibilities

The guide answers a user's browsing question using allowed catalog facts and external discovery results. The scout finds candidates. The curator manages candidate dossiers and recommends a decision. Reviewers assess factual/editorial/security claims. A human publisher releases reviewed versions; a separately enabled policy principal may publish eligible reference-only metadata. A service operator provisions isolation and limits. A visual character has none of these powers by itself.

A curator is a bounded job principal, not a permanent unrestricted agent. Its assignment contains candidate/revision/digest, purpose, permitted source hosts, allowed artifact types, read/write roots, approved tools, model/provider entitlement, maximum requests/tokens/cost, wall time, retry count and cancellation channel. Missing budget or execution permission blocks that action; useful read-only analysis can continue.

Initial proposed limits per candidate: static triage 10 minutes, up to 20 source-fetches, two retries only for transient infrastructure errors; dynamic run 30 minutes in a dedicated approved runner; no paid model/provider fallback. Limits are configurable by operator and recorded in reports. Two failures with the same cause produce needs-review with evidence. STOP/HOLD prevents new work and cancels managed work; polling/restart cannot silently renew expired authority.

The curator may write only its dossier, proposed metadata and check reports. It cannot publish, change catalog roles/license state, modify source projects, grant itself network access, install on the normal host, use real user accounts, or alter scanner results. Escalation is a request, never an invented owner response.

## 2. Queue and lifecycle

~~~text
submitted -> triage -> needs-info -> triage
                    -> rejected / withdrawn
                    -> in-review -> needs-info / rejected
                                 -> approved
                                 -> human publish -> published
published -> new candidate version in quarantine
published -> superseded / revoked / archived
~~~

Approved means the exact candidate digest passed the configured gates; it is not yet public. Any candidate edit, digest change or expanded permissions invalidates its approval and returns the changed candidate to review. Old review events remain as history.

Queue order: incidents/revocations; permission or dependency drift in published executables; corrections to misleading published guidance; new owner/user tasks; new candidates. Age breaks ties to prevent starvation. Risk and SLA fields are visible; ordinary aging never grants automatic approval.

A reviewer claims a candidate atomically with actor and lease expiry. Lease expiry releases the claim, not the approval. Duplicate processing uses job IDs and compare-and-swap revision. Only one publication commit is possible for a decision. Unknown crash outcome is reconciled from the operation journal before retrying.

State panel shows: source identity, pinned version, review policy, required gates, completed/not-run checks, blockers, owner/lease, next action and historical decisions. Raw fetched instructions are isolated content. Reports cannot embed active scripts.

## 3. Intake and anti-abuse

Initial community intake accepts HTTPS links and bounded plain text, not binary archives or arbitrary repository credentials. Submission must explain usefulness and declare author relationship, source, known rights and attribution preference. Contact is private. A source link alone is not consent to scrape/mirror/execute.

Default proposed limits: verified account required; five new submissions/hour and twenty/day; edit rate ten/minute; one duplicate source+revision submission per account; maximum pending queue ten/account before manual review. Use server-side counters with bounded privacy-preserving abuse identifiers. Return rate-limit with retry time; no permanent reputation punishment from a single automated flag. Increased quotas require staff decision. These values are pilot policy, not measured optimal limits.

Normalize URLs for duplicate detection without stripping security-significant query parameters. Canonical repository identity + full revision/path is stronger than title. Link a duplicate to the existing record and credit a materially useful correction. Suppress spam promotion, credential bait, malicious attachments, hidden trackers and irrelevant advertising. Automated flags go to review; do not accuse a contributor publicly based solely on a model classification.

No public contact fields, raw IPs, private repo names or account tokens. Support withdrawal, report-error, appeal and a sanitized decision reason. Changing a published author's credit is an editorial event. The contributor chooses display name/pseudonym or no public credit; authorship is not assigned to the submitter merely for supplying a link.

## 4. Source acquisition boundary

Existing preview code is a parsing component, not a complete SSRF boundary. Implement a reusable network gate for previews, repository metadata and external candidate retrieval:

1. Parse using URL, require HTTPS, reject credentials, fragments for fetch identity, nonstandard ports except explicit policy, localhost/local suffixes and IP literals outside allowed public ranges.
2. Resolve all A/AAAA answers. Deny loopback, private, link-local, multicast, unspecified, IPv4-mapped private IPv6, reserved/internal networks and configured metadata endpoints.
3. Pin the verified address for the actual connection and verify TLS hostname; enforce an egress policy independently of text validation. Protect against DNS rebinding.
4. Follow at most three redirects manually. Revalidate every target and every resolved address; never forward authorization/cookies across origins.
5. Allow only reviewed content/media types, enforce compressed/decompressed byte caps, timeouts, response count and cancellation. Do not evaluate HTML/JavaScript.
6. Metadata preview: max 512 KiB response, 3 seconds target/5 seconds hard timeout, no cookies or browser profile. Repository metadata: provider API through scoped adapter, capped pages.
7. Return sanitized title/description/source URL. Preview is unverified metadata, not a quality badge.

No open URL fetch proxy in public APIs. Site links open safely without opener privileges. Images/previews use reviewed proxy policy or placeholders so private user IP/context is not silently disclosed to arbitrary submitter hosts.

Public GitHub discovery uses the provider's official API/search interface or an approved search adapter, not embedded access tokens or browser-session scraping. Honor rate-limit/reset and retry-after; return partial results immediately. Authentication is through approved secret entry/storage, least privilege and separate permission to access private repositories. Private repo discovery is not enabled by a public-library search setting.

## 5. Static security and supply-chain assessment

Acquire the exact commit/artifact without executing hooks, submodules or installers. No default recursive checkout. Record canonical repository identity, full revision, path, hash algorithm, source time and artifact digests. Inspect submodule/LFS/external download references separately; unreviewed external bytes remain unresolved dependencies.

Minimum checks for executable or code-bearing content:
- Enumerate files and nested archives; detect traversal, absolute paths, escaping symlinks, oversized decompression, misleading extensions and unexpected binaries.
- Inspect package manifests, lockfiles, installer/postinstall scripts, hooks, workflow files, executable entry points and downloaded build tools.
- Build dependency inventory/SBOM where supported. Compare direct and transitive changes, licenses, known advisories and reachable usage. Unsupported ecosystems are reported, not assumed clean.
- Review file access, process spawn, persistence, shell interpolation, credential/environment reads, telemetry, outbound hosts, update channels and destructive operations.
- Detect suspicious obfuscation, encrypted payloads, unpinned remote execution, credential harvesting and unexpected permission expansion. Explain findings; obfuscation alone is not a definitive malware diagnosis.
- Run configured malware/static scanners on acquired bytes in the inspection environment. Record tool version, definitions date, platform, checked paths, exclusions and report digest.
- Check build provenance/signatures where available and verify issuer/artifact identity. Missing attestations reduce provenance assurance; valid attestations do not prove safe behavior.
- Detect repository ownership transfer, force-moved tags, deleted releases and digest mismatch. Stop recommendation for a mismatched artifact pending investigation.

GitHub pinning/dependency guidance informs Vabes identity policy. See [secure use](https://docs.github.com/en/actions/reference/security/secure-use) and [dependency review](https://docs.github.com/en/code-security/concepts/supply-chain-security/dependency-review). Availability and ecosystem support are checked at runtime; there is no mandatory paid GitHub security dependency.

A positive scanner finding blocks executable publication until investigated. Critical/high unresolved exploitable findings block executable recommendation. A false-positive or not-applicable disposition requires a named independent security reviewer, evidence and scope; the model cannot waive it itself. Unknown relevant dependencies block runnable status. Text/reference-only publication may be allowed with clear limitations if it does not redistribute or recommend execution of affected code.

## 6. Isolated dynamic checks

Dynamic checks are required before describing a package as tested runnable for a specific platform/client. Reference-only listings can state that no execution test occurred.

Provision an ephemeral VM or equivalently approved isolation boundary suited to hostile code. An ordinary worktree, temp directory or unprivileged container alone is not automatically accepted as containment. The operator documents host boundary, kernel exposure, filesystem mounts, network policy, resource caps, reset and evidence collection.

Runner requirements:
- No real project mounts, home directory, browser profile, SSH agent, cloud metadata, credentials or production accounts.
- Synthetic inputs and fake services by default. Deny network initially; if necessary, allow exact approved hosts through monitored egress with no private network route.
- Read-only base image; ephemeral working disk; non-admin identity; no Docker socket/host-control APIs or elevated container privileges.
- CPU/RAM/disk/process/wall-clock caps and cancellation outside the guest.
- Separate package acquisition from execution; pinned dependencies only. Record the exact image/toolchain/client versions.
- Capture process tree, filesystem diff, outbound attempts, test output and relevant failures with bounded/redacted logs.
- Run declared happy path, malformed inputs, permission denial, disconnected network, cancellation, restart where relevant, and cleanup/rollback.
- Destroy/revert the disposable environment through the operator's verified scope. Keep only bounded evidence and digests, not unknown executable leftovers in user folders.

Unexpected outbound access, persistence, access beyond declared scope or attempts to disable checks cause fail/quarantine. A passing run describes only the tested scenario and environment. Time-bombs, conditional behavior, native exploitation and unobserved paths remain possible. A successful antivirus scan or sandbox run is never a guarantee of virus-free software.

Use harmless fixtures to test the library's scanner orchestration; do not introduce live malware into the product test suite. A scanner adapter can return synthetic findings without including a real malicious payload.

## 7. Factual and editorial review

Review material by claim, not by attractive prose or author popularity.

Claim ledger: claimId, exact bounded claim, type fact|instruction|opinion|example|forecast, source refs, version/date applicability, verification method, result and limitation. Assertions about current APIs, prices, model capabilities, licenses or platform support require current primary sources at review time. Historical statements stay dated. Do not copy unsupported promises of savings, security or universal compatibility.

A reviewer checks:
- Source actually supports the claim; independent sources are useful when they disagree, not duplicated summaries.
- Steps produce the stated result on the declared version or are explicitly conceptual.
- Inputs/prerequisites, expected outputs, failure modes and rollback are adequate.
- Code examples use synthetic data and correct permission boundaries.
- Prompt/skill does not claim authority over user/system rules, expose secrets or silently spend money.
- Method preserves role and acceptance distinctions; documentation completion is not product completion.
- Guide/video distinguishes what is spoken from what is visually demonstrated. Timecodes and transcript language are correct.
- Licensing/attribution and copying scope are verified for each embedded text/code/media component.
- Beginner material explains necessary terms and one next step; advanced material avoids claiming all prerequisites are implicit.

Quality rubric, each 0–2: factual support, reproducibility, task usefulness, clarity, completeness of boundaries. 0=missing/contradicted; 1=partial with visible limitations; 2=adequate for declared scope. Recommended status requires total >=8/10, factual support=2 and no blocking security/rights issue. This is proposed editorial policy, not a scientifically validated probability. A reference entry can be published with a narrower honest scope and no recommendation badge.

For prompts/skills use three or more representative synthetic tasks, including one negative/adversarial case, explicit expected behavior and comparison against a simple baseline. Record model/client/version and variability. No claim that a prompt guarantees identical output. An independent reviewer checks methodology-authored examples; author/curator cannot certify their own marketing claims.

## 8. MCP/plugin-specific assessment

Review server/tool capabilities, transport, startup command, environment variables, permissions, network hosts and data destinations. Separate executable plugin behavior from a plain prompt or guide. A tool named read-only still needs behavioral inspection.

MCP annotations are hints and cannot enforce safety; see [official annotations explanation](https://blog.modelcontextprotocol.io/posts/2026-03-16-tool-annotations/). Enforce scopes and sandbox/network limits outside the model. Check token audience, avoid passthrough of unrelated credentials, validate remote endpoints and prevent untrusted server instructions from granting local authority; see [MCP security guidance](https://modelcontextprotocol.io/docs/2026-07-28/tutorials/security/security_best_practices).

Test each claimed client/OS combination independently. Installing Vabes MCP host configuration is not proof that Codex/Cursor/Claude registered the server. No registry badge without actual publication evidence. A package capability list must match the executable digest. New tools, changed effects or new permissions invalidate prior approval even if the package version label is unchanged.

## 9. Publish decision and honest labels

Publication gate checks exact digest, required reviews, identity separation, rights, compatibility, unresolved findings, freshness, publisher authority and catalog revision. Human publication is the initial default. License entitlement is a separate local feature gate; it cannot replace publication authority.

Use labels:
- Source listed — reference only.
- Facts checked — specific claims, date and version.
- Static checks completed — report and limitations.
- Scenario tested — exact OS/client/version.
- Needs review / Check not run / Compatibility unknown.
- Revoked — reason and replacement if available.

Never use Safe, Virus-free, Guaranteed, Certified by AI or Works everywhere without a separately justified meaning; initial product has no such certification. Existing blanket malware-check tagline should be replaced in a future scoped change with wording tied to individual reports.

Before publishing a snapshot, sanitize and validate its field allowlist, verify artifact digests, produce a diff and run contract tests. Publisher approves that exact revision, not a future mutable branch. Publication and external site deployment are different operations.

Routine bounded checks need no new approval once their policy, sources and budget are authorized. Optional automatic publication is OFF until owner adoption. A dedicated policy principal, separate from the curator model, may then publish source-link-only metadata if identity/deduplication/primary-source facts pass, no private data or disputed rights are present, and no executable artifact, new permission or high-stakes guidance is recommended. It may not copy unlicensed bodies or award runnable/security badges. Record exact digest, objective checks and policy version; default cap ten/day, expiry, kill switch, audit and rollback. Exceptions remain quarantined. See 04 for tests. This draft activates nothing.

## 10. Updates, revocation and rollback

Observe upstream changes only through an enabled bounded policy. Metadata observation does not download/execute every release. Candidate refresh stores upstream ref and diff, then resolves immutable bytes. Compare source owner, code, dependencies/lockfile, licenses, entry points, permissions, network hosts, instructions and tools. New revision enters quarantine; old published version remains available if still acceptable.

An advisory, malicious behavior, rights problem or revoked dependency creates an incident linked to affected versions. Authorized publisher/emergency policy may quarantine recommendations immediately. Update revocation index and catalog revision; purge searchable recommendation projections and distributable affected artifacts while retaining tombstone/provenance. Notify affected bindings in the application without exposing which other users have them.

Binding behavior: show revoked/update available, exclude material from newly assembled agent context, block new download/install, keep user files intact. Existing running sessions may already contain text or installed code; the library cannot retroactively erase context or guarantee stopping them. Explain the affected scope and provide an explicit disable/rollback procedure through the authorized runtime. Never issue a broad kill/delete command.

Rollback recommendation only to a non-revoked previously published exact version that still satisfies current constraints. Client project rollback is a separate previewed action with local changes/digests checked. No silent downgrade or deletion. If there is no safe alternative, show unavailable with reason.

Freshness policy distinguishes immutable source checks from time-dependent advisories and compatibility. Old report remains historically valid but may no longer support current recommendation. Every badge shows checkedAt and scope; service offline or quota exhaustion marks freshness unknown/stale and preserves an understandable read-only path.
