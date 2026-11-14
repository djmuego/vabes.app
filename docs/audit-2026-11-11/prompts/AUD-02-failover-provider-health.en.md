# AUD-02 — Failover and provider health

Priority: P0 · Block 0 · Findings: A-03, A-04, M-01 (data part) · Depends on: AUD-01 · Global rules: `00-README.en.md`

## Context

`runMcpPrimaryWithFailover` (`app/lib/vabes-connector-executor.mjs:46-51`) calls exactly one CLI. When that provider is out of quota (Codex: until 2026-11-17 06:15), not signed in or misconfigured, the owner gets an error although two other providers are installed and working. After AUD-01 every failure carries a class and, for limits, a reset time.

## Goal

When the requested provider cannot answer, the next healthy provider answers in the same call, the reply says who answered and why, and a provider known to be blocked is not called again until its reset time.

## Scope

1. **Health store.** New `app/lib/architect-provider-health.mjs`. Per provider (`claude`, `codex`, `cursor`): `installed`, `version`, `lastOkAt`, `lastFailure { at, class, detail }`, `blockedUntil`, `consecutiveFailures`, `firstEventMs` (when known). Kept in memory and persisted atomically to `<owlDir>/architect-provider-health.json`. Pure update functions: `recordSuccess`, `recordFailure`, `isAvailable(provider, now)`.
   - `limit` with `retryAt` → `blockedUntil = retryAt`. `limit` without a time → block for 30 minutes.
   - `auth`, `usage`, `not-installed` → block for 10 minutes (the owner may fix it), then allow one probe call.
   - `timeout`, `empty`, `unknown` → no block after the first failure; block 5 minutes after three in a row.
2. **Failover executor.** Replace the body of `runMcpPrimaryWithFailover` with a real implementation (keep the export name, add the alias `runArchitectWithFailover`):
   - order = requested provider first, then the configured order without duplicates; skip providers that are not installed or blocked;
   - try in order; on failure record it and continue;
   - on success return `{ ok: true, source, reply, sessionId, route, answeredBy, failoverFrom, attempts: [{ provider, class, retryAt }] }`;
   - if all fail, return the failure of the requested provider plus `attempts`, and a message that lists each provider with its cause and reset time.
   - A Claude chat bound to a session (`claudeBound`) fails over without the session: the fallback provider receives the recent history as today.
3. **"Auto" means the order,** not the saved single channel. New owl setting `planning.failoverOrder` (default `['claude','cursor','codex']`) and `planning.failover` (default `true`). A route explicitly chosen in the chat is still tried first.
4. **Never fail over** when the failed attempt may already have changed files: until AUD-05 defines modes, treat every attempt as read-only except Cursor without `--mode`; for that case fail over only on classes `limit`, `auth`, `usage`, `not-installed` (the provider did not start work).
5. **Surface it.** `publicStatus` of owl gains `providers` (the health projection, no secrets). The reply `warning` line states the answering provider and skipped ones, for example «Ответил Claude · Codex: лимит до 17.11 06:15». The label of the route selector is not changed in this task: no edit of `app/index.html` here, the label moves to AUD-12 (changed on 2026-11-14 so that this task can run in parallel with AUD-04A).
6. **Journal.** One journal line per attempt (reuse AUD-01 journal).

## Out of scope

Streaming, council mode, UI redesign of status (AUD-12, AUD-16), local-model fallback.

## Mode

IMPLEMENT in a worktree; apply with a restart in an owner-present window.

## Files

`app/lib/vabes-connector-executor.mjs`, `app/lib/architect-provider-health.mjs` (new), `app/owl-brain.mjs` (settings section, status, call site), tests. Resolve "auto" on the server (`owl-brain.mjs` and the executor); do not change `app/lib/planning-compose-options.mjs`, `app/index.html` or `app/monitor.mjs`. Sign BOARD lines as `Cursor-A`; base = the newest BASELINE line on BOARD.

## Tests (fake runner, fake clock)

- Requested Codex returns `limit` with a reset time → Claude answers; result has `answeredBy: 'claude'`, `failoverFrom: 'codex'`; Codex is not called on the next message; it is called again after the reset time.
- All three fail → `ok: false`, message lists three causes.
- Explicit route `cursor` succeeds → no other provider is called.
- Health file survives a simulated restart (write, new instance, read).
- Setting `planning.failover = false` → single attempt, as before.
- Three `timeout` failures in a row → provider blocked for 5 minutes.

## Acceptance (PASS)

Tests pass. Owner-present smoke: with route "Авто" a read-only question is answered by Claude while Codex is blocked; the reply line names Codex as skipped with its reset time; `architect-provider-health.json` shows `blockedUntil` for Codex.

## Stop conditions

A failover would require sending the prompt to a paid API route; `owl-brain.mjs` is claimed by another task.
