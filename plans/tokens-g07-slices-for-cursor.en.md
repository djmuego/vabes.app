# TOKENS-DATASET-CURATION — bounded G07 delivery slices

Decision ID: TOKENS-DATASET-CURATION. Canonical requirement remains G07; this is a delivery split, not a new feature or task ID. Owner GO covers log cleaning, quality/progress and API-equivalent cost inside G07. Original logs remain immutable; no raw-log deletion, training, external upload, paid calls, runtime restart, deployment, main publication or permission changes.

## Evidence and current boundary

- Canonical map G07 is P1 and currently partial: token budgets and monetary equivalent remain ahead; cache/input/output must stay distinct and cost must carry rate/date provenance.
- The existing handoff `plans/tokens-log-curation-for-cursor.en.md` combines local source adapters, a six-stage curation engine, quality/progress measures, UI and API-equivalent cost. That breadth is the reason for this split.
- `app/monitor.mjs` currently reports aggregate Codex usage and Claude usage from JSONL; Cursor usage is null because its runner uses text output. Do not change a running worker's output mode or rewrite historical accounting as part of dataset curation.
- Source evidence, completed implementation, runtime application and owner acceptance are separate states.

## Slice A — local collection and deterministic curation core

**Goal:** produce a reproducible, inspectable local dataset candidate without touching source logs.

**Owned files:** new `tools/log-curation/**` engine/CLI and focused tests; only a narrowly scoped adapter module if required. Do not edit `app/monitor.mjs`, `app/index.html`, provider runners, or user archive UI in this slice.

**Scope:** explicit adapters for authorized existing local Codex/Cursor task logs and already-authorized Claude logs, plus a manually selected official ChatGPT export. Unsupported sources report unavailable. Implement immutable source snapshot hashes, deterministic six-stage processing, rationale as optional user-authored metadata (never hidden chain-of-thought), redaction, episode identity/deduplication, scoring with version, and manifest/report output. CLI defaults to `--dry-run`; `--apply` writes only to a new output directory chosen in config. Never mutate or delete inputs.

**Acceptance:** mixed-source fixture; unknown adapter; duplicates with distinct useful solutions; preserved UTF-8/code whitespace; absent rationale accepted; raw hash unchanged; redaction and malicious HTML/prompt/path/zip fixtures; thresholds 0 and 100; bounded sample size; count conservation; repeatable/idempotent output; stale apply/cancel/crash behavior; usage null distinct from zero. No imported code executes. Exact CLI command and result in READY.

**Stop:** any ambiguity about source authorization or output path; no external service fallback. K may take this only after exact claims on target paths are clear. Submit source-only READY; do not add a UI stub.

## Slice B — quality and work-progress metric engine

**Dependency:** Slice A stable episode/manifest schema. Independent pure module and fixtures; do not integrate UI or alter accounting.

Implement the three defined measures from the parent handoff: dataset usable share; matured task outcome with explicit test/reviewer/owner evidence states; rework only when complete attempt history proves repair before acceptance. Preserve unknowns, right-censored work, missing registry coverage, observation window, source/scorer version and task mix. Include median/p75 cycle time only where start/completion events exist; never infer owner labor, model ability, wellbeing or causation.

Acceptance uses manually computed denominators: 2/3 plus 1/10 aggregates to 3/13; changed cutoff cannot imply progress; rejected/open/unknown episodes stay visible; missing history is unknown; partial periods are marked; empty denominator is unavailable; scorer-version mismatch blocks comparison or recomputes both periods. Source coverage and test/review coverage accompany every rate.

## Slice C — API-equivalent cost and usage provenance

**Dependency:** stable local archive/usage provenance from Slice A; may proceed independently from B after contract review. Preserve existing G07 accounting. Add only available measured values; estimates are explicitly labeled with rate source/date and measured/estimated basis. Cache, input and output remain separate. Missing usage/rates/model is null/unknown, never zero. API-equivalent cost is an estimate, not subscription cost, savings, invoice or billable amount. No live provider calls and no model selection/ranking from unmatched usage.

Acceptance includes known/unknown usage, missing rates, cache arithmetic, rate-date provenance, historical values unchanged, and no invented Cursor token counts. Any required change to live runner output format is a separate decision and is out of scope.

## Slice D — archive UI and integration

**Dependencies:** A report/manifest contract; B/C only when their data is available. Single writer required for `app/index.html`, `app/monitor.mjs` and archive integration points. Recheck claims before starting.

Expose source/date/project/threshold selection, preview-before-apply, progress/cancel, per-source capability/errors, and links to a local JSONL/report. Empty, unsupported, all-rejected, partial-parse, mobile and unknown-usage states must be truthful. All filters apply consistently to preview, archive, totals, drilldown and export. Do not fabricate progress, model usage or sample data. This slice does not change default reporting or schedule behavior.

Acceptance: UI/API fixtures from parent handoff; validated local path boundary; user can cancel; original source hashes unchanged; runtime status separately reported. No server restart or deployment.

## K routing

After the currently active W107 claim is safely released, and only if exact target claims are clear, K's next G07 task is Slice A. Keep W91/P0 and the manifest's higher-priority customer-path work ahead where applicable. If A is blocked by a real claim or source-authority issue, choose another independent manifest task. Do not start B/C/D ahead of their stated contracts or create a second G07 ID.

## Sequence and completion

A → B and C (parallel only on disjoint files) → D. Each slice has its own claim, READY SHA and finite acceptance. A slice may be source-complete while the full G07 feature remains incomplete. Keep the existing P1 G07 roadmap state partial until the relevant slices are implemented and verified.
