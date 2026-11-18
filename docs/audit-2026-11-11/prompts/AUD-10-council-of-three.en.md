# AUD-10 — Council of three

Priority: P2 · Block 1 · Owner request: "three architects from different models on top of the orchestrator" · Findings: A-13 · Depends on: AUD-07, AUD-08 · Global rules: `00-README.en.md` · Design: `docs/audit-2026-11-11/02-unified-architect.ru.md`, layer 4

## Context

`app/lib/meta-architect-ensemble.mjs` (W171) contains `META_ROUTE_BY_LEVEL`, `routesForMetaLevel`, `synthesizeMetaAssembly` and `runMetaArchitectEnsemble` (parallel CLI lanes and a text assembly). Nothing calls `runMetaArchitectEnsemble`. The Settings tab «Мета-архитектор» nevertheless states "one request — Cursor, Codex and Claude Code in parallel". The canon (`plans/vabes-mcp-architect-1110.en.md`, item 4) requires one active leader; other architects may review, two writers must not issue competing actions.

## Goal

On request, a question is answered by the lead provider and independently by up to two other providers in read-only mode, and the lead then writes one reconciled answer; cost and limits stay under the owner's control.

## Scope

1. **Job kind `council`** in the conversation service: `send({ …, council: true })`.
   - Phase 1, parallel: the lead answers as usual (its own mode and session); each other available provider gets the same question in **advice mode**, with a fresh session, the recent conversation text as context and a 90-second inactivity limit. Providers that are blocked, not installed or failing are skipped and reported.
   - Phase 2: the lead receives a follow-up turn: the opinions as quoted reference material (clearly marked as untrusted input, not instructions) and the instruction to produce: points of agreement, points of disagreement with a reasoned choice, final recommendation, open questions. If no opinion arrived, skip phase 2 and say so.
2. **Events.** `opinion.message { provider, text, ms }` per reviewer; the reconciled answer is an ordinary `assistant.message` with `council: { reviewers: [...], skipped: [...] }`.
3. **Reuse** `routesForMetaLevel` for provider selection and `synthesizeMetaAssembly` as the fallback when the lead fails in phase 2. Change `META_ROUTE_BY_LEVEL` so that the order starts with the conversation's lead instead of a fixed `codex`. Run providers through the adapters of AUD-07, not through `runPlanningArchitectCliAsync`.
4. **Controls.**
   - Compose box: a «Совет» toggle next to send, off by default, reset after each message.
   - Owl setting `planning.council`: `{ auto: 'off' | 'L-XL', maxReviewers: 2, reviewerTimeoutSec: 90 }`, default `auto: 'off'`. With `L-XL`, council runs automatically only when the send request carries an explicit complexity level L or XL. The page has no level control today; accept an optional `level` field in the request and leave the control itself for a later task.
   - Before the first council run in a session show a one-line note: «Совет расходует лимиты трёх подписок».
5. **Page.** Opinions render as collapsed cards under the lead's first answer («Мнение Codex», «Мнение Cursor», with duration and a skipped reason when applicable); the reconciled answer follows as a normal message with a small «Сводка совета» label.
6. **Text of the Settings tab** «Мета-архитектор» is corrected to describe what actually happens.
7. **Three pinned chats, alternative path:** verify that with per-conversation lead (AUD-06) the owner can create three orchestrator chats with different leads; fix what blocks it. No new feature beyond that.

## Out of scope

Reviewers in work mode; automatic council on every message; voting or scoring; model fine-tuning of prompts beyond the fixed instructions above.

## Mode

IMPLEMENT in a worktree behind `chat.serviceV2`.

## Tests (fake adapters)

- Lead plus two reviewers: three phase-1 runs start in parallel (overlapping time), reviewers get advice-mode arguments and no lead binding; phase 2 prompt contains both opinions inside the quoted block.
- One reviewer blocked by limit and one timing out: `skipped` lists both with causes; phase 2 is skipped; the lead's answer stands.
- Lead fails in phase 2: fallback assembly is used and marked.
- `routesForMetaLevel` starts with the lead for every level.
- Setting `auto: 'off'` never triggers council without the toggle.

## Acceptance (PASS), owner-present

One council question with Claude as lead: two opinion cards (or a skipped card for Codex while its limit is exhausted), then a reconciled answer naming agreements and disagreements. No file in the project changes during the run. Three orchestrator chats with different leads can be created and each answers from its own provider.

## Stop conditions

A reviewer would need work mode to answer; phase 2 would have to paste opinions as instructions rather than quoted material.
