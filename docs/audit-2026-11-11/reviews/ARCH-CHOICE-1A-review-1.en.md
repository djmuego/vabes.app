# ARCH-CHOICE-1A review 1 — Lane-S (STRONG)

Head `2784fc9a88c5f9378ebdd6d77875c350996af940` (branch `cursor/ARCH-CHOICE-1A`), base `ab153098440b559f4e45d22921a6cc97cc1c6e75`. Reviewed in `.worktrees\_review-B`, HEAD verified. Diff: 12 files, +454/-24, all inside Part A scope.

## Scope item → evidence

| Part A item | Result | file:line / evidence |
|---|---|---|
| 1 model per request, argv pair, list + pattern check | Partly | `architect-provider-models.mjs` `resolveArchitectModelRequest` (pattern, then list) and `architect-cli-mode.mjs` (`--model` Claude/Cursor, `-m` Codex, separate argv items, never a shell string). Rejection returns `invalid-model` before any CLI start (`owl-brain.mjs` ~858). **But the validated id is sent to every engine of the reserve chain — BLOCKER 1.** |
| 1 `usage` class → «<Провайдер> не принял модель <id>» | Done | `planning-architect-cli.mjs` `failPlanningCli` `usageModel`. |
| 2 model lists, seeds, validation, ≤12, public projection | Done | `mergeArchitectProviderProfiles`, `sanitizeProviderProfilesPatch`, `projectProviderProfilesPublic`; `owl-brain.mjs` settings route and projection. |
| 3 `answeredBy` + `model` on reply and journal | Done | `planning-architect-cli.mjs` ok/fail paths, `vabes-connector-executor.mjs`, `architect-channel-journal.mjs`, `owl-brain.mjs` reply. |
| 4 default order claude → codex → cursor | Done | `architect-provider-health.mjs` `DEFAULT_FAILOVER_ORDER`; saved order untouched. |
| 5 limit parser: `hit your … limit`, `limit reached` | Done | `architect-cli-errors.mjs` `LIMIT_RX`. |
| 5 `resets <time>` forms `7:10pm`, `7pm`, `19:10`, date before time, IANA zone | Partly | Probe at now=2026-11-19 02:50+08: `7:10pm (Asia/Singapore)` → `…T19:10:00+08:00`; `7pm` → ok; `Nov 21, 9am (Asia/Singapore)` → ok; **`19:10` → `null` — BLOCKER 2**; `7pm (Europe/London)` → `null` (see FIX 1). |

## Blockers

1. **A model chosen for one engine is passed to the reserve engines.** `runArchitectWithFailover` calls `runCli({ ...input, channel: provider, … })` for each provider in turn and `runCli` forwards `input.architectModel` unchanged (`vabes-connector-executor.mjs` ~111). The id is validated in `owl-brain.mjs` only against `cliChannel` (the requested channel; under `auto` the default channel). Example: the owner picks Claude + `opus`; Claude is at its limit; the chain goes to Codex with `-m opus` (probe: `buildArchitectChannelArgs({channel:'codex', architectModel:'opus'})` → `[…, '-m', 'opus']`). Codex refuses the model, the failure is classed `usage` and the reserve — the point of the task — does not answer, or answers wrongly labelled. Same for `auto`. Fix: in `runArchitectWithFailover`, give `architectModel` only to the provider the model was validated for (the explicitly requested one; none under `auto`); every other provider gets the CLI default. Test with a fake CLI runner (no real CLI): Claude fails with a limit while `architectModel:'opus'` → the Codex argv has no `-m`; and the mirror case. Mutation to survive-check: pass the model to all providers → test fails.
2. **`resets 19:10` is not read** (task item 5 names it explicitly). `parseClock12Token` accepts only `am|pm`. Fix: accept the 24-hour form `H:MM` / `HH:MM` as well (and keep 12-hour). Test the three forms from the task plus the date form on the exact log text with the damaged separator, and `null` for an unreadable one.

## Fixes (non-blocking unless the architect says otherwise)

1. Zone offsets are a three-entry table (`asia/singapore`, `utc`, `europe/moscow`), duplicated in `architect-provider-models.mjs` (dead copy, unused there) and `architect-cli-errors.mjs`; any other IANA zone gives `null` (falls back to the 30-minute block, so safe). Prefer `Intl.DateTimeFormat` with `timeZone` to get the offset, and delete the unused copy. Fixed offsets also ignore DST.
2. No test pins the model in the failover path or in the journal row (`answeredBy`, `model`); add with Blocker 1's test.
3. `vabes-connector-executor.mjs` ok-branch indentation is off (`? {` at column 2) — cosmetic.

## Tests run (own worktree, at the head)

- Whole app suite on Node 24 in the machine slot (released): 1599 tests, 1595 pass, 0 fail, 4 skip → 0 net-new vs the empty control list. Output `.tmp\audit\ac-suite.tap` in the review worktree.
- Focused six files: 69/69.
- Mutations (reverted, worktree clean): list check off → 1 failure; Codex `-m` dropped → 2 failures; Cursor override dropped → 1 failure. The `LIMIT_RX` mutation did not apply (sed no-op), so it is unchecked; the "model forwarded to every provider" mutation is not caught by any test (Blocker 1).

## For the owner (after rework and apply)

Pick Claude + `opus`, make Claude unavailable (or use a chat while it is at its limit): the answer must come from Codex without a model error and the foot must say who answered.

VERDICT: NO-GO
