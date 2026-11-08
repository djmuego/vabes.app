VERDICT: GO-SEC cursor/BOARD-INCIDENT-SLA-3 b7c9009a2e172ba44f9d50a2430ae6d785516959

Scope: R5 restart preflight (pure decision module, tools CLI, restart-server.ps1 hook). 4 files, +265.

Checks (worktree .worktrees/sonnet-review-SLA-3, exact sha):
- Focused monitor-restart-preflight.test: 6/6. Full npm test: 121/122; the only failure is app/pdf-report.test (vm "process is not defined"), reproduced on parent b7c9009~1 -> pre-existing, unrelated.
- Mutation: flipped `!allowUnreviewed` -> `allowUnreviewed` in decideRestartPreflight: 2 tests failed; reverted.
- Security: no secrets read/printed; network = fetch to 127.0.0.1:7090 only, 5s timeout, failure -> liveVersion null; no process killed by the new code (pre-existing Stop-Process in restart-server.ps1 untouched); git diff failure/missing sha -> reviewed=false -> blocks (fail closed); override only via explicit flag/env VABES_RESTART_OVERRIDE=1.

Findings (non-blocking, fix before relying on the gate):
1. restart-server.ps1 blocks only on exit code 2. A preflight crash (exit 1, e.g. unreadable monitor.mjs) or missing node (`$nodePf` null) lets the restart proceed -> fail-open. Treat any non-zero exit / missing node as block unless override.
2. `$reviewedSha` is a hardcoded literal (611fd81...) in the .ps1; it must be bumped per review or the gate permanently blocks (or silently goes stale). Source it from a file/BOARD verdict.
3. Preflight runs unit tests including provider-limit-integration.test; if testFiles list is empty `node --test` runs the default glob - harmless but unintended.
4. launch/** is outside lane S ownership; the change was authored by K and is reviewed only, not edited.

POST-REVIEW OPUS: restart/process-control path (findings 1-2). No restart was executed by S.
