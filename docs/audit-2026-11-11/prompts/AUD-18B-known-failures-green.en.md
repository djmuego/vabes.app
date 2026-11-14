# AUD-18B — Make the 20 known failures green: stale expectations and hermetic tests (slice 2 of AUD-18)

Priority: P1 · Block 4 · Parent: `AUD-18-green-baseline-local-gate.en.md` · Input: `..\evidence\AUD-18-triage.en.md` (slice 1: 14 stale expectations, 6 environment, 0 embed drift, 0 product defects) · Depends on: the newest BASELINE line on BOARD, which must be the one written after `rc-aud-0` was applied · May run in parallel with AUD-03 and AUD-04B · Global rules: `00-README.en.md`

## Goal

The whole app suite on Node 24 fails only where a named owner or a later task is responsible, and every change to a test is justified by an accepted change of the product.

## Scope — test files only

1. **Stale expectation (14 rows of the triage).** Update the test to the behaviour that is live and accepted. For every row give the commit or the BOARD line that changed the behaviour. If you cannot find the accepting change, do not touch the test: put the row into the list "needs the owner's decision". Never weaken a test to make it pass: when a count changed (for example 4 → 9 MCP tools), assert the new count and the names.
2. **Tests of frozen areas and of voice-live** (Home, map, sphere, cyber-home, W89): change them only when the triage row proves the expectation is stale against an accepted change; otherwise record the test as `owned-by <area>` and leave it failing.
3. **Environment — paths that depend on the current directory (2 rows).** Resolve paths from `import.meta.url`. The test must pass when the suite is started from the repository root and from `app\`.
4. **Environment — chat image, 404 (2 rows).** Find what the test needs (an asset or a route) and give it a fixture inside its own temporary folder. If it needs an asset that is kept out of git on purpose, add an explicit skip condition with the reason, and count such tests separately in the report.
5. **Provider-limit tests (3 rows) — the class "environment" is not accepted without proof.** These tests guard limit detection, which is safety behaviour. Show in the report: the exact code the test evaluates, where `laneProviderLimit` is defined in the product, and why it is missing in the test's VM. If the harness cuts source text and misses a dependency that was added later, repair the harness so that the real product code runs. If the product code itself throws, it is a product defect: change nothing, report it, and stop for these three.
6. **`app/lib/mcp-host.test.mjs`** ("builtin Vabes stdio server completes a real MCP handshake"): leave it to AUD-03, which works on that module in the same wave. Record it as deferred.
7. **Embed drift report (read-only for the product).** The triage found no failure of class "embed drift", yet on 2026-11-14 a rebuild of two bundles changed six functions of the page: no test sees that drift. Inside your worktree run each bundle generator that writes into `app/index.html` (`tools/build-project-plan-launch.mjs`, `tools/build-chats-hub.mjs`, and the others you find by their `VABES_*_START` markers), record per bundle whether the file changed, how many lines, and which functions differ (`git diff -U0 -- app/index.html`), then restore the file with `git checkout -- app/index.html`. Never commit a regenerated file. Write `docs/audit-2026-11-11/evidence/embed-drift-1114.en.md`. For each differing function say which side looks newer and why. Fix nothing.

## Out of scope

Product code: a product defect is reported, not fixed here; `app/index.html`; the gate script, CI and versioning of AUD-18; deleting a test or skipping it without the reason and the count in the report.

## Mode

IMPLEMENT in a worktree: `git worktree add .worktrees\cursor-AUD-18B -b cursor/AUD-18B <newest baseline branch from BOARD>`. Before you start, refresh the control list for that baseline (see `REVIEWER.en.md`, step 6) and use the refreshed list, not the one of `bb91064`.

## Files

The test files named in the triage and their local helpers; the two evidence documents. Nothing else.

## Acceptance (PASS)

Whole app suite on Node 24: every remaining failure is in the report with its owner or reason (`owned-by`, deferred to AUD-03, needs the owner's decision, product defect); no test fails that passed before. The report has one table: test → class → action → citation. The drift report exists.

## Stop conditions

A row needs a product change; a test of a frozen area would have to change without a proven accepted change; the provider-limit trio turns out to be a product defect.
