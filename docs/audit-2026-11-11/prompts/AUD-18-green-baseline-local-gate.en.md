# AUD-18 — Green test baseline and local gate

Priority: P1 · Block 4 · Findings: Q-01, Q-02 · Depends on: AUD-04 (Node 24) · Global rules: `00-README.en.md`

## Context

`node --test` from the repository root on 2026-11-11: 1153 tests; on Node 22.14.0 (the runtime of the live board) 29 fail; on Node 24.20.0 19 fail. The names of the 29 are listed in `docs/audit-2026-11-11/evidence/measurements.ru.md`, section 8. Groups:

- account module (Better Auth, profile, avatar, account API, monitor account route) — fail only on Node 22 because `StatementSync.columns()` is missing;
- embed parity (`index.html embedded status feed matches…`, `…live-speech-volume runtime verbatim`, `…voice-live runtime verbatim`, `index embeds project plan launch bundle…`, `patch wires VabesBatchControls into BATCH_UI`) — generated blocks drifted from their sources;
- stale layout and wiring expectations (`header has Vabes wordmark…`, `project planning keeps its own architect chat…`, `served mascot script order…`, `cyber home defers quiet mode…`, `cyber stage static assets…`, `intentional quadrants…`, `seven subagents lazy-load…`);
- terminal cycle feed (three tests);
- provider-limit detection (three tests);
- `builtin Vabes stdio server completes a real MCP handshake`;
- `catalog api returns phase 0+1 cards for authorized request`;
- `monitor dispatch wires only the dedicated controller…`, `shared integration candidate is idempotent…`.

There is no automated check on GitHub; `package.json` has only `"test": "node --test"`.

## Goal

The full suite is green on Node 24, and one local command tells an agent whether its change is safe to hand over.

## Scope

1. **Triage each failing test** on Node 24 into one of: (a) product defect — fix the code; (b) stale expectation after an accepted change — update the test and cite the BOARD line or commit that changed the behaviour; (c) embed drift — regenerate with the matching `tools/build-*.mjs` or `tools/embed-*.mjs`; (d) environment-dependent — make it hermetic (temp folders under `<repo>/.tmp`, injected clock, no real processes). Write the triage table into the report. A test is never deleted or skipped without a reason in the table.
2. **Provider-limit and cycle-feed tests** concern safety behaviour (limit detection, log reading). Treat failures there as product defects until proven otherwise; coordinate with the owner of those modules through BOARD before changing expectations.
3. **Embed rule.** Add `tools/check-embeds.mjs`: runs every generator in check mode and reports blocks that differ from their source. It becomes part of the gate.
4. **Local gate** `tools/gate.ps1` (and `npm run gate`): verifies Node major 24; `npm ci` state; `check-embeds`; script parse test; the full `node --test` run with a TAP summary; prints `GATE PASS` or the list of failures; writes `.tmp/gate-last.json` (time, commit, counts) for the diagnostics panel. A fast mode `-Changed` runs only tests next to changed files plus the parse and embed checks.
5. **Minimal CI** (prepare only, do not enable without owner GO): `.github/workflows/gate.yml` for pull requests and `release/*` branches on Linux with Node 24, running the pure test set that does not need Windows. Mark Windows-only tests with an explicit skip condition and count them separately.
6. **Versioning.** `package.json` version becomes the single source (see AUD-04); add a `CHANGELOG.md` entry rule to the gate: a change under `app/` without a changelog line produces a warning, not a failure.

## Out of scope

Rewriting tests for style; coverage targets; end-to-end browser automation; enabling CI or branch protection.

## Mode

IMPLEMENT in a worktree. Several small claims are fine (one per test group).

## Acceptance (PASS)

`npm run gate` on Node 24 prints `GATE PASS` with zero failures; the triage table accounts for all 19 (29 on Node 22) failures with a class and a link to the fix; `check-embeds` reports no drift; the workflow file exists and is disabled or untriggered until the owner's GO.

## Evidence

Before/after TAP summaries; the triage table; `gate-last.json`.

## Stop conditions

A failing test guards behaviour owned by an active claim (voice-live, cycle chat, Home): leave it, record it as `owned-by <claim>` and exclude only that test from the gate with an expiry date.
