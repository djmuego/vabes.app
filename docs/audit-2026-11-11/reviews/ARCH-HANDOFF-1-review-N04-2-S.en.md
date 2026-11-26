# ARCH-HANDOFF-1 (N04) — review 2, Lane-S, STRONG, short form

Head `beba6899138d4cdc2f7275044651061b9ef12f72` (`fable/ARCH-HANDOFF-1`), base `5f97c9c01271607285f67fd26a45d0251ef41116`. Worktree `.worktrees/_review-B`, HEAD verified. Rework of the NO-GO at `0e47237` (Lane-C review N04, blocker B1). Diff to the old head: `assignment-proposals.mjs` and its test only (+57/-4).

| Blocker | Result | file:line |
|---|---|---|
| B1 legacy ID scan fails open | CLOSED | `app/lib/assignment-proposals.mjs:220-236`: an error resolving another project's dispatch dir, or on `existsSync` of its proposal file, now throws `legacy-proposal-scan-incomplete`. The scan runs at `:310`, before `ensureDirectory`/`publishOnce`, so nothing is written. An absent `assignment-proposals` folder is still "free" (`existsSync` false). |
| Acceptance test required by review 1 | PRESENT | `assignment-proposals.test.mjs:421-461`: legacy Vabes record kept, EACCES injected on Vabes' dispatch dir, same ID from Luna refused with `legacy-proposal-scan-incomplete`; tree snapshot equal, no ledger entry, no Luna record. |

## Tests (own worktree, Node 24, at the head)

- Focused (`assignment-proposals` + `module-assignment-eligibility`): 28 / 28 pass.
- App suite in the machine slot: 1588 tests, 1584 pass, 0 fail, 4 skip; control list empty, 0 net-new. Output `.tmp/audit/N04b-app.txt`.
- Mutations, each reverted (worktree clean):
  - M1 dir-resolve error swallowed again: the new test fails (21/22).
  - M2 existing legacy file reported as free: the legacy-load test fails (21/22).
  - M3 whole legacy scan disabled: 2 fail (20/22).

## Non-blocking notes

- Fail-closed is global: a registered project with no `.dispatch` folder or no absolute `statusFile` now stops handoffs from every project. That is the safe reading of review 1; the integration step must be told, and the registry should be clean before the route is wired.
- Unchanged from review 1: no route wires this API; ledger path, live chat/MCP and owner acceptance are separate checks.

VERDICT Lane-S ARCH-HANDOFF-1 fable/ARCH-HANDOFF-1 beba6899138d4cdc2f7275044651061b9ef12f72 GO (STRONG)
