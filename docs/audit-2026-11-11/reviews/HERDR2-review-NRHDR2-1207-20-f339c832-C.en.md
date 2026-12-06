# HERDR-2 round 2 independent review

VERDICT: **NO-GO** on `f339c832d54bc8150b1dd03393a13f4ff2f9c415`.

Task: NRHDR2-1207-20. Reviewer: Codex, night-codex Vabes. Recorded at owner-supplied time **2026-12-07 02:42 UTC+08:00**, iteration 17, free RAM 4 GB. Base: `818b8ad9415dd59bd979ee761d8aa37ebffcd569`. Review branch: `codex/night-NRHDR2-1207-20`. No product edits, live Herdr calls, runtime apply, merge, push, Docker or Bash.

Source: root vault `Obsidian/50 Спеки/HERDR-2 — промпт агенту из табло.md` (not present in the reviewed branch), BOARD's prior NO-GO entries and NHDR2-1207-21 READY at 02:35. Exact source diff: `git diff 818b8ad9 f339c832 -- app/lib/herdr-write.mjs app/lib/herdr-write.test.mjs app/monitor.mjs`.

## Blocking findings

### HIGH R1: STOP and the write kill switch can change during the final process scan and still allow sending

`app/lib/herdr-write.mjs:92` checks enabled, then STOP, then awaits `dup`. At `app/monitor.mjs:713`, `dup` launches and awaits a fresh PowerShell process scan. The final call at `herdr-write.mjs:125` therefore still has an asynchronous gap **after** checking STOP and enabled. A STOP created, or `herdr.write` disabled, during that scan is not checked again before the reservation and `agent.prompt`.

Independent regression R1 changes STOP to an empty string during the second async duplicate scan: expected `stopped`, observed `delivered`, one prompt. A separate R1 case turns enabled off at the same point: expected `disabled`, observed `delivered`, one prompt. These are deterministic callback races, not transport failures.

Required fix: await the expensive scan first; re-read synchronous local STOP/HOLD and write-switch state after the last asynchronous operation, immediately before reservation/send. Preserve the in-flight lock and check error paths. Cover both changes during the final scan, not only changes during `agent.list`.

### HIGH R2: unreadable history silently resets duplicate/rate evidence after restart

`app/lib/herdr-write.mjs:60` sets `history = []`, and line 62 catches every read failure as if the journal did not exist. A later successful reservation append does not prove prior history was readable. This leaves the earlier history-read NO-GO unresolved.

Independent regression R2 first delivers a synthetic task, constructs a restarted prompter, injects `EACCES` only for reading that fixture journal while permitting writes, and repeats the identical task at the same supplied test time. Expected `journal` refusal; observed `delivered` and a second prompt. The fixture file really contains the first reservation. No OS permissions or live files are changed.

Required fix: only a genuinely missing journal may initialize empty history. Read/parse failures must keep writes disabled until history is safely reconstructed; do not cache failed loading as a valid empty history. Test failure/recovery and malformed/truncated records conservatively.

### HIGH R3: process enumeration errors silently reuse a stale snapshot

`app/monitor.mjs:437` returns a Promise that resolves on spawn exceptions, child errors and invalid JSON (lines 444–446), without indicating failure or invalidating `PROCS`. `herdr-prompt` at line 713 then uses `laneProcs(l).length` from the previous snapshot. An empty/one-process snapshot authorizes sending even though the fresh duplicate check never completed successfully.

Independent regression R3 evaluates the actual `refreshProcs` function in an isolated VM with a fake throwing spawn and an old empty `PROCS`. The same callback sequence used by the action returns zero and the prompter reports `delivered`, one prompt. No process is spawned. A pre-existing duplicate absent from the cached snapshot would therefore be missed.

Required fix: return a validated fresh snapshot or an explicit failure; refuse the write on enumeration failure. Do not silently fall back to `PROCS`. Add a finite scan timeout and validate process-query exit/error status, not merely JSON shape.

## Additional boundedness findings

- **MEDIUM:** `refreshProcs` has no timeout. A child that never emits close/error leaves the send awaiting the final duplicate scan with the pane in flight indefinitely. This follows directly from the new Promise; no real hung process was started.
- **MEDIUM:** readback now observes elapsed time but still exceeds the spec's six-second deadline: `herdr-write.mjs:140–143` checks before sleeping and does not give `agent.get` the remaining budget. The independent virtual-clock test yields **6750 ms** for three default 250 ms sleeps and three 2000 ms timeouts. Use a monotonic clock, recheck after sleep and bound request timeout by the remaining deadline. This is an improvement over 24 full timeouts, but not a strict six-second bound.
- Pane-id reuse remains the previously recorded conditional risk, not a newly proven failure; actual Herdr restart behavior was not exercised.

## Previous NO-GO closure matrix

| Requirement | Result at reviewed SHA |
| --- | --- |
| Empty/unreadable STOP refuses | Fixed for stable state; core empty-STOP test and extracted monitor helper pass. Race R1 remains. |
| Reserve before prompt; refuse failed append | Fixed for successful history loading; independent pre-send observation, restart and append-failure tests pass. Read-error R2 remains. |
| Actor cannot come from client `by` | Fixed: fixed server actor, monitor omits `body.by`; caller text is absent from journal. |
| STOP/HOLD/duplicates refreshed immediately before send | Partial: changes during agent.list are caught; R1 and R3 remain. |
| Readback by elapsed time | Partial: elapsed limit exists, but remaining timeout budget is not enforced. |
| Write flag read per request | Fixed for ordinary calls and config read errors; R1 remains during final scan. |
| Escaped request body limit / 413 | Fixed in extracted control-handler test: 3000 quotes accepted; 24001-character body returns 413. |
| Hash only after secret validation | Fixed: secret, disabled and STOP refusals have null hashes in independent tests. |

## Validation and reproduction

Run commands from this review worktree. The test harness uses only synthetic files, injected request callbacks and isolated VM excerpts. It does not import/start the monitor. Mutation modules are built in memory from the reviewed source; no product file is modified. Fixtures are retained under the system temporary directory.

| Command | Observed result |
| --- | --- |
| `node --check app/monitor.mjs` | PASS, exit 0. |
| `node app/lib/herdr-write.test.mjs` | 3/12 pass, 9 fail. Named-pipe requests cannot reach the local fake server in this sandbox; expected results become `unavailable`. No transport PASS claimed. |
| `node app/lib/herdr-adapter.test.mjs` | 9/12 pass, 3 fail; direct transport error `herdr io EPERM`, plus dependent timeout/assertion failures. |
| `node docs/audit-2026-11-11/reviews/HERDR2-NRHDR2-1207-20.test.mjs` | PASS 9/9 independent checks. Readback test documents the remaining 6750 ms overrun; it does not assert six-second compliance. |
| Same command with `--regressions` | FAIL 4/4 safety assertions: STOP race, disabled race, unreadable-history repeat, failed scan. Each reaches a synthetic prompt despite expected refusal. |
| Same command with `--mutant=stop` | Mutation killed: 7 pass / 2 fail, exit 1; empty STOP and late empty STOP incorrectly deliver. |
| Same command with `--mutant=reserve` | Mutation killed: 7 pass / 2 fail, exit 1; missing pre-send reservation and unwritable journal are detected. |
| `git diff --check 818b8ad9 HEAD` | PASS for the implementation. |
| Staged review `git diff --cached --check` | PASS. |

Full application suite, CI, live transport, actual process enumeration and UI/runtime acceptance were not run. Independent injected tests do not replace the unavailable transport tests. No network/repository refresh was attempted. The review task is complete with NO-GO; this is not an executor-blocked task.

Instruction conflict: executor.md requests Russian commits; the higher-precedence project charter and owner language policy require English agent-only commits. The review commit follows English; the owner vault report is Russian.
