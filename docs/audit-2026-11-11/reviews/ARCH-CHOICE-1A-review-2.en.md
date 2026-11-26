# ARCH-CHOICE-1A review 2 — Lane-C (STRONG)

Head `906299ed4274b8c94ed84fafe61bcb7fb2cf569a` (`cursor/ARCH-CHOICE-1A`), base `ab153098440b559f4e45d22921a6cc97cc1c6e75`. Reviewed in `.worktrees\_review-C`; `HEAD` matched and the worktree was clean. The diff is 13 app files, +534/-24; no coordination files or `app/index.html`.

## Scope item → evidence

| Part A item | Result | file:line / evidence |
|---|---|---|
| 1. Validate a model for the selected CLI, pass it as argv, reject invalid IDs before a CLI starts | Partly | `app/lib/architect-provider-models.mjs:96-123` validates the ID; `app/owl-brain.mjs:858-885` rejects before invoking the route; `app/lib/architect-cli-mode.mjs:36-68` builds separate arguments; `app/lib/vabes-connector-executor.mjs:148-209` scopes a model to its selected provider. The helper tests do not exercise the route's no-spawn requirement. A manual fake-spawn probe returned `invalid-model` for both an out-of-list ID and a forbidden character, with `spawns=0`. |
| 1. CLI refusal is classed as `usage` and names the rejected model | Done | `app/lib/planning-architect-cli.mjs:406-436`; the usage branch builds the provider-specific message. |
| 2. Seed model profiles, validate settings IDs, cap lists at 12, expose only public profile data | Partly | `app/lib/architect-provider-models.mjs:17-82,126-165`; `app/owl-brain.mjs:411-421,491,597-601`. The profile tests at `app/lib/architect-provider-models.test.mjs:16-53` do not pin the Codex strong model, the 12-item cap, or the public projection. Mutating the cap from 12 to 24 and omitting Codex `strongModel` each left all four tests passing. The config has `model=gpt-6-luna` and `strongModel=gpt-6-astra`. |
| 3. Return `answeredBy` and model on the response and journal row | Done | `app/lib/planning-architect-cli.mjs:413-430,706-723`; `app/lib/architect-channel-journal.mjs:36-52`; exercised at `app/lib/planning-architect-cli.test.mjs:436-459` and `app/lib/architect-failover.test.mjs:195-231`. |
| 4. Default reserve order is Claude → Codex → Cursor; saved order remains usable | Done | `app/lib/architect-provider-health.mjs:6,218-224`; default order asserted at `app/lib/architect-cli-errors.test.mjs:89-92`, and custom order is used by `app/lib/architect-failover.test.mjs:67-130`. |
| 5. Classify Claude limits and parse reset times, dates, and IANA zones | Partly | `app/lib/architect-cli-errors.mjs:29-130`; tests at `app/lib/architect-cli-errors.test.mjs:65-87` cover the Claude phrase, a 24-hour time, one separator variant, and an unreadable string. The implementation supports only three fixed zone offsets and mishandles invalid or expired values (blockers below). |

## Test requirement → evidence

| Task test requirement | Result | file:line / evidence |
|---|---|---|
| Argument tables for all three engines, with and without a model | Done | `app/lib/architect-cli-mode.test.mjs:19-45` checks model overrides for all three and existing no-model provider/mode cases. |
| Unknown model and forbidden ID do not start a CLI | Missing as an automated test | No `architectModel` case in `app/owl-brain.test.mjs`; the manual fake-spawn probe returned `invalid-model` for both and counted zero spawns. |
| Model is not placed in a shell command | Done | `app/lib/planning-architect-cli.test.mjs:436-459`; enabling shell use for a model caused the test to fail. |
| Seed lists, default and saved reserve order | Partly | Profile seed at `app/lib/architect-provider-models.test.mjs:16-21` checks Codex's ordinary model but not its strong model; default and custom order are covered at `app/lib/architect-cli-errors.test.mjs:89-92` and `app/lib/architect-failover.test.mjs:67-130`. |
| `answeredBy` and model in the reply and journal | Done | `app/lib/planning-architect-cli.test.mjs:436-459`; failover source is asserted at `app/lib/architect-failover.test.mjs:195-231`. |
| Exact Claude limit text, required reset forms, and an unreadable form | Partly | `app/lib/architect-cli-errors.test.mjs:65-87` checks the phrase, a 24-hour form and unreadable text; it does not test a dated reset or an IANA zone other than Singapore. |
| A reset blocks that provider until the parsed time and the reserve answers | Partly | `app/lib/architect-failover.test.mjs:67-130` checks blocking and fallback with the older `try again at` form, not the new Claude `resets` form. |
| Mutations of the model-list check and shell-argument rule fail tests | Done | The list-check mutation failed `architect-provider-models.test.mjs`; enabling shell for a model failed `planning-architect-cli.test.mjs`. |
| Whole app suite and no net-new failure names | Done | Node 24 suite: 1603 / 1599 pass / 0 fail / 4 skip; 0 new failing names. |

## Blockers

1. **The reset parser does not support IANA zones generally.** `app/lib/architect-cli-errors.mjs:64-68` hard-codes `Asia/Singapore`, `UTC`, and `Europe/Moscow`; valid zones such as `Europe/London` and `America/Los_Angeles` return `null`. Parse the supplied IANA zone with timezone-aware rules, including DST. Add tests for at least these zones and verify the returned offset for the supplied date.

2. **Invalid reset times and past dated resets can produce a wrong timestamp.** `parseClock12Token` at `app/lib/architect-cli-errors.mjs:32-41` does not bound the hour or minute. With `now=2026-11-19T10:00:00+08:00`, `resets 25pm (Asia/Singapore)` returns `2026-11-19T37:00:00+08:00`; `resets Nov 18, 9am (Asia/Singapore)` returns `2026-11-19T09:00:00+08:00`, which is already past. Validate 12-hour values and calendar dates, then select the next valid occurrence. Add tests for malformed clocks and a date that has already passed.

3. **The required invalid-model no-spawn behavior has no automated route test.** The new test at `app/lib/architect-provider-models.test.mjs:23-34` verifies only that the helper returns `ok:false`; no `owl-brain.test.mjs` case sets a fake CLI spawn and proves that both an unknown model and a forbidden ID stop before the CLI. The manual probe on this head returned `invalid-model` twice with zero spawn calls, so the current path behaves correctly, but the task explicitly requires this regression check. Add the route-level fake-spawn test and show both cases leave the spawn count at zero.

4. **STRONG coverage does not pin required model-profile invariants.** The cap and Codex strong-model mutations both survive the current profile tests. Add checks that the Codex seed includes both configured IDs, that no profile exposes more than 12 models, and that the public settings projection contains the lists and order without private fields. The current code implements these paths, but a broken cap or missing strong seed would pass the suite.

## Mutations

- Removing the allowed-model list check failed `architect-provider-models.test.mjs` (1 failure).
- Enabling shell use when a model is present failed the argv test (1 failure).
- Forwarding the selected model to every provider failed the reserve-engine test (1 failure).
- Disabling the 24-hour reset parser failed its test (1 failure).
- Removing the Claude session-limit matcher failed the classification test (1 failure).
- Raising the profile cap from 12 to 24 passed all four profile tests (coverage gap).
- Omitting the Codex `strongModel` from the seed passed all four profile tests (coverage gap).

All mutations were reverted. The review worktree is clean.

## Tests

- Focused tests on Node 24: 54/54 passed.
- Whole suite inside `app\` on Node 24 in machine slot `vabes-c`: 1603 tests, 1599 passed, 0 failed, 4 skipped; slot released successfully. There are 0 new failing names against the empty control list inherited by base `ab15309` from baseline `5f97c9c`.
- `git diff --check` passed; no remaining worktree changes.

## Owner acceptance after rework and apply

Repeat the task's owner-present checks: Claude + `opus`, Codex + its strong model in another chat, the saved-order auto label, and a Claude limit that falls back to Codex with the same reset time shown in status.

## Rework handoff

Read `D:\project\vabes.app\docs\audit-2026-11-11\reviews\ARCH-CHOICE-1A-review-2.en.md` — it is the review of your ARCH-CHOICE-1A work. Carry out the rework on the same branch exactly as written there, then stop and report.

VERDICT: NO-GO
