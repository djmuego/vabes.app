# CURSOR-TERMINAL-START — review of the rework at 2fb9f6d (Lane-S, short form)

Head `2fb9f6dff79aa44aeb90df9cf89173ecc349c43d`, base `5f97c9c…`, checked out in `.worktrees/_review-B` (rev-parse verified). Rework of the NO-GO at `804eb14` (blocker: a pre-log launcher failure left no diagnostic).

| Blocker / scope item | Where | Result |
| --- | --- | --- |
| Hidden ordinary launch keeps detached + no parent lifetime | `app/monitor.mjs` spawnOpts, `detached: true`, stdio fds to `launch-startup.log` | holds; unchanged detach |
| Launcher stdout/stderr durable before loop.log exists | `monitor.mjs` `openCycleLaunchStartupLog`; `terminal-cycle-feed.mjs:5-11` | holds |
| Failed pre-log exit recorded | `noteCycleLaunchStartupFailure`, `terminal-cycle-feed.mjs:13-27`, called from `onHiddenExit` | holds, only when loop.log is missing/empty |
| Terminal feed shows it | `createCycleFeed` reads `launch-startup.log` first | holds (M3 caught) |
| fd closed, no leak | `onHiddenExit` closes `launchLogFd` on exit/error | holds |

Tests (own worktree, Node 24): focused terminal bundle 47/47; app suite 1576 tests / 1572 pass / 0 fail / 4 skip = 0 net-new vs empty control.

Mutations (reverted, tree clean):
- M2 stdio back to `'ignore'`: 4 failing. Caught.
- M3 feed ignores the launch file: 1 failing. Caught.
- M4 no `noteCycleLaunchStartupFailure` call: 1 failing. Caught.
- **M1 remove the `if (!code) return;` guard: 47/47 still pass. SURVIVES.** A clean exit 0 (or a signal exit with null code) with an empty loop.log would then write `launch failed: exit 0/null` into the owner's terminal feed. The guard is a must rule ("record only a failed launch") with no test.

## Blocker (test only)
B1. Add to `terminal-cycle-launch.test.mjs` a case: launcher exits 0 (and one with null code) before loop.log exists → `launch-startup.log` gets no «launch failed» line. Product code stays as is.

Owner-present, separate: group-window count and a real failed launch on Windows.

VERDICT: NO-GO (one test-only blocker B1; everything else GO)
