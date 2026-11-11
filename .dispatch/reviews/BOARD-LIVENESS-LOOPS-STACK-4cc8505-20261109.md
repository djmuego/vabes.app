# BOARD-LIVENESS-LOOPS-STACK review 4cc8505

Reviewed at: 2026-11-09T07:53:13+07:00 (2026-11-09T00:53:13Z)

Candidate: cursor/STATE-GUARD-LOOPS-MAIN, verified READY SHA 4cc8505a0ca046c0f1f23ec909959a80018352df.

Verdict: NO-GO for this source-only candidate. runnerPath is optional in isRunnerProcessAlive and classifyLiveness; when omitted, a matching PID is treated as the lane runner without checking its command line. This violates L1 in plans/board-liveness-identity-for-cursor.en.md.

Reproduction against the candidate module:

    classifyLiveness({
      pidFile: '4242',
      procs: [{ pid: 4242, alive: true, cmdline: 'unrelated-worker.exe' }],
      logTail: 'idle - sleeping 60s'
    })
    // { procAlive: true, state: 'idle', liveness: { reason: 'pid-alive', duplicateRefusedWarn: false }, ... }

Evidence: current worktree HEAD exactly matches the READY SHA and is clean; the commit adds only app/lib/board-liveness-identity.mjs and its test. The module and tests are byte-identical to prior reviewed commit ddc4bb18c3a04fb9152591d3565d830cc7a321a4. Focused existing test node --test app/lib/board-liveness-identity.test.mjs passes 10/10, but has no missing/blank runnerPath case. git diff --check is clean. No monitor wiring, runtime, restart, provider, or deployment acceptance.

Next bounded task for K: make the runner path a required validated input at the pure classifier boundary. Missing or blank path must fail explicitly and must never produce procAlive: true; add missing/blank-path regressions while preserving matching-path duplicate-refused, mismatched-path, stale-PID, no-PID, and STOP/HOLD cases. Submit a newer clean READY SHA. Keep monitor wiring and runtime/restart outside this slice.
