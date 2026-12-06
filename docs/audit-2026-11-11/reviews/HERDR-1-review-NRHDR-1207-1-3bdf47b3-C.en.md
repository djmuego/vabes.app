# HERDR-1 independent review — NRHDR-1207-1

Review time supplied by the owner: 2026-12-07 00:12 (UTC+08:00).
Reviewer: Codex. Author: Claude.
Target: `claude/HERDR-1-1206` at `3bdf47b353d3685fec8aeb4ff6037afd0307e8d8`, parent `de92a272`.
Review branch: `codex/night-NRHDR-1207-1`.

## Verdict

**NO-GO pending transport validation. No confirmed actionable source defect was found in the reviewed delta.**

The required fake named-pipe suite was executed, but three cases could not validate their intended behavior because the sandbox rejected connection to the test pipe (`herdr io EPERM`). This is an environment limitation, not evidence that the adapter is defective. Do not treat the author's earlier 12/12 result as an independent reviewer PASS. The review task is complete; deployment/merge approval is withheld until these cases pass in a permitted environment.

## Scope and evidence

- Source: primary-tree `Obsidian/50 Спеки/HERDR-адаптер.md`, `plans/herdr-adapter/01-handoff.en.md`, and BOARD READY/RELEASE HERDR-1 at 2026-12-06T22:56:27+08:00. The spec explicitly replaces event subscriptions with 1.5-second polling for Herdr 0.9.5; this documented change is not a finding.
- Read all five files changed by the target commit. Production sources remain byte-for-byte unchanged in this review branch.
- `app/lib/herdr-adapter.mjs:62-76`: the polling adapter sends only `agent.list` with empty parameters, caches snapshots, and uses capped retry delays. The exported generic request helper is not exposed through a new API route; no production write-method call was added.
- `app/monitor.mjs:38-39,240-241,268,278,498-503`: optional lane mapping, threshold forwarding, silence suppression, per-lane Herdr field, and top-level Herdr field are wired. Existing timeout and HOLD behavior remains intact in focused fixtures. Status reads cached data; it does not await the transport.
- `app/lib/herdr-adapter.mjs:104-107`: blocked alert is orange, has no action, and retains stable text while blocked. It clears for working/idle/done/unavailable. This is one stable current alert, not a new action on each status poll.
- `app/index.html:25819-25821`: laneRow includes the state chip, uses existing style tokens, supports RU/EN, escapes pane content, and omits the chip when no lane mapping exists. Verified by executing the extracted renderer, not by a visual browser inspection.
- Added `app/herdr-review.test.mjs`: executes extracted monitor/renderer functions with synthetic inputs, never imports the running monitor, never opens a pipe, and never reads real lane logs or credentials.

## Validation

| Command | Result |
| --- | --- |
| `node app/lib/herdr-adapter.test.mjs` | **9/12 PASS; 3 FAIL under sandbox transport restriction.** First request fails with `herdr io EPERM`; malformed-response matrix then receives the wrong error for its fixture; reconnect case times out waiting for connection. |
| `node app/provider-limit-integration.test.mjs` | **3/3 PASS.** |
| `node app/herdr-review.test.mjs` | **6/6 PASS.** Configured thresholds 2/10/20 minutes, before/exact boundary; silence suppression; timeout/HOLD preservation; lane field compatibility; stable alert; top-level wiring; RU/EN and escaping. |
| `node app/herdr-review.test.mjs --mutant-remove-threshold` | **Mutation killed: exit 1, 5 PASS / 1 FAIL.** Threshold test fails at line 44 with `1 !== 0`: premature alert appears. |
| `node --check app/lib/herdr-adapter.mjs` | PASS. |
| `node --check app/monitor.mjs` | PASS. |
| `git diff --check` | PASS. |

The mutation removes exactly ` || now - hz.since < blockedMin * 60000` from an in-memory module copy. It does not edit production source or leave a mutant on disk. The normal integration test and mutant use the same assertions and the real monitor threshold-forwarding expression.

## Limitations and follow-up

1. Re-run the two requested suites and reviewer suite at the reviewed SHA plus these tests in an environment that permits the fake test named pipe. Do not use a live Herdr instance as a substitute. In particular, independently validate request framing, malformed/oversized responses, timeout, disconnect and reconnect.
2. No full app suite, full server startup, HTTP request, browser layout review, CI, live Herdr, real agents, or owner acceptance was performed. The author's separately reported base failures were not re-tested and are not new findings here.
3. The existing 13-lane performance test passes, but measures the adapter's view helpers only; it is not a benchmark of the complete monitor `status()` function.
4. No push, merge, release mutation, deployment, or runtime restart was performed. HERDR-2/3 remain outside this review.

Policy precedence: commit messages are English per the owner's language policy and root CLAUDE.md; this overrides executor.md's older Russian-commit instruction. User-facing reporting stays Russian. All review event timestamps use the supplied Now value.
