# P0 monitor false-quota call-site follow-up for Cursor

Status: NEEDS BUILD, separate from the reviewed P0 classifier source slice. C reviewed architecture only; K owns implementation after checking exact claims and releasing any conflicting writer. No runtime claim.

## Finding
`app/monitor.mjs:196-199` builds one provider-limit input from parsed loop lines plus the latest iteration log tail, then passes their concatenated text to `detectProviderLimit`. This lets quoted historical/fixture/tool-output text affect current lane status even when the current iteration is idle. The reviewed P0 source at `abc74fbde0f2f5bda73c58312566c33250467245` does not change this monitor call site; see `.dispatch/review-queue.json` and `plans/codex-false-provider-limit-for-cursor.en.md`.

## Bounded change
K: change only the monitor-to-classifier contract and focused tests, primarily `app/monitor.mjs`, `app/provider-limit.mjs` and their existing tests/fixtures. Do not edit loop launchers, STOP/HOLD state, provider config, secrets or runtime processes. Do not add a second classifier. The monitor may classify a quota stop only from an already-supported structured signal tied to the current invocation and provider. Historical line/log text is context for display only and must not be authoritative input. If the current supported data has no such signal, produce unknown/no quota classification; preserve ordinary failure, STOP/HOLD and guard behavior.

## Acceptance
- Reproduce the reported quoted fixture/diff text in an old iteration log while current state is `IDLE DISPATCH-GATE`; status remains idle and has no provider-limit alert.
- A supported structured current-invocation refusal signal still produces provider/project/type and reset timestamp or unknown, using offline fixtures only.
- The same text in docs, fixtures, echoed diff, tool output, RESULT text, prior iterations and unrelated stderr stays negative.
- HOLD/STOP and normal errors keep their existing outcomes; no auto-resume or unbounded retry is added.
- Focused tests exercise the production `laneStatus`/monitor call path or a shared production helper actually called by it, not a parallel reimplementation.
- READY report identifies changed files, test command/result, unsupported telemetry, and source-only/runtime status. No live provider call, runner restart, or runtime application.

## Stop condition
If no supported structured refusal signal reaches this call site, leave quota status unknown and report the exact missing field/event. Do not restore text matching or invent positive fixtures. Submit a newer READY SHA for C review after claim release.
