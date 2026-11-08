# BOARD-LIVENESS-IDENTITY-WIRE — review 7381722a

- Checked at: 2026-11-02 18:04:18Z / 2026-11-03 01:04:18 +07 (system clock).
- Candidate: `cursor/BOARD-LIVENESS-IDENTITY-WIRE`, HEAD `7381722a9b258000f9f91a8eaa24692d17369e12`.
- Scope: source integration only. No tests rerun; READY reports 16/16 focused and one full-suite failure. Runtime/restart remain unverified.

## Verdict: NO-GO for L1 process-identity acceptance

`app/monitor.mjs` invokes `resolveLaneLivenessFromMonitor` with `pid`, log lines, timing, and `isPidAlive: alive`; it does not supply `runnerPath` or `runnerCmdline`. The adapter then calls `classifyLiveness` with a process record containing only `{ pid, alive, cmdline: '' }` and no `runnerPath`. In `board-liveness-identity.mjs`, `isRunnerProcessAlive()` treats a missing `runnerPath` as sufficient and accepts any live process at that PID. Thus PID reuse or an unrelated process can be classified as the lane's live runner, contrary to spec L1 (PID plus runner command-line identity).

`defaultRunnerPathForLane()` exists but has no production call site. The integration harness injects the adapter into an extracted `laneStatus` function and likewise does not assert runner identity. Passing the duplicate-refused fixture only proves the PID-alive path; it does not close the L1 gap.

## Bounded next task for K

In a separately claimed slice, obtain the PID's actual command line using the existing safe process-inspection path, supply the lane-specific runner token (`managed-loop.mjs` or `cursor-loop.ps1`) to the adapter, and fail closed when identity cannot be verified. Add adapter/production-call-site fixtures for matching runner, mismatched runner, and missing command line; retain duplicate-refused warning, stale PID => down, and STOP/HOLD behavior. Submit a newer READY SHA. No restart or runtime claim in that slice.

## Evidence limits

Read-only source review of the verified commit. No tests, runtime, provider, or restart actions performed. No edits to BOARD/status: BOARD currently has an explicit `BLOCKER STATE-REVERT` instruction to stop board edits pending audit.
