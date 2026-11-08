# RUNNER-DISTRIBUTION A2 review ? 2026-11-03

Candidate: `cursor/RUNNER-DISTRIBUTION` at `ade500d345268c858b7a67fe72949e503d06dab0`.
Evidence: clean worktree HEAD verified at `D:\project\vabes.app\.worktrees\cursor-RUNNER-DISTRIBUTION`; reviewed diff in `app/lib/runner-distribute.mjs`, `app/lib/runner-distribute.test.mjs`, and `tools/runner/distribute.mjs` against the canonical v2 spec `D:\project\vabes.app\plans\runner-distribution-for-cursor.en.md`. No tests or runtime actions performed.

## Verdict: NO-GO for A2

The v2 spec requires a `CHIEF ARCHITECT GO RUNNER <lane>` BOARD line before `--apply`. The CLI accepts `--apply` for any positive lane and `applyRunnerDistribution()` performs writes without checking that authorization. This enables a live lane script write through the new CLI absent the required per-lane decision.

There is also a partial-write hazard: `applyRunnerDistribution()` backs up and writes the target runner before resolving the project BOARD path. If project mapping is invalid or BOARD resolution fails, the runner has already changed without its required audit line. Preflight lane identity, authorization, and BOARD target before any write; ensure failures during the write sequence restore the backup or otherwise leave a clear recoverable state.

## Bounded next task for K

Add a fail-closed per-lane GO check in the apply path using the exact mapped project BOARD, require an unambiguous `CHIEF ARCHITECT GO RUNNER <lane>` line, and resolve/validate every destination before writing. Add focused injected-I/O tests for absent GO (zero writes), wrong-lane GO (zero writes), missing BOARD mapping (zero writes), authorized success, and a write failure after backup. Keep dry-run behavior unchanged. Submit a clean newer READY SHA. Do not run `--apply` against real lanes; no live lane writes, restart, or runtime claim.

## Scope

Source review only. No lane deployment, restart, merge, or runtime verification.
