# N15 VABES-MAC-BOOTSTRAP-1119 — review 2 (short form) at cceaabc

Reviewer: Lane-S. Head `cceaabc224a57855b37f481444a693049bd05dc3` (cursor/VABES-MAC-BOOTSTRAP-1119), base `5f97c9c…`. Previous head `910c732` (my NO-GO, review N15-910c732-S). Worktree `.worktrees/_review-B`, HEAD checked before every run.

Diff 910c732..cceaabc: two test files only (+21 lines); no product change.

| Blocker of review 1 | Where closed | Result |
|---|---|---|
| B1 monitor.mjs must use `resolveMonitorLanesFile` | `app/lib/monitor-lanes-path.test.mjs:22-27` (source assert on `monitor.mjs:74`, plus no `path.join(here,'lanes.json')`) | closed |
| B2 launch must refuse win32 before spawn | `tools/vabes-mac-bootstrap.test.mjs:53-65` (`platform:'win32'`, spawnImpl throws) | closed |

Mutations (reverted, `git status` clean of tracked changes):
- M1 `monitor.mjs:74` back to `path.join(here,'lanes.json')`: monitor-lanes-path 2 pass / 1 fail — caught.
- M2 `assertDarwin(platform)` removed at `vabes-mac-bootstrap.mjs:104`: bootstrap 7 pass / 1 fail — caught.

Tests: focused 11/11. Whole app suite in `app\`, Node 24, machine slot: 1575 tests, 1571 pass, 0 fail, 4 skip = 0 net-new vs control (empty list). Output `.tmp/audit/suite-N15-cceaabc.tap`.

Note (not a blocker): the M1 test is a source-text assert, so it pins the wiring shape; acceptable for a one-line wire.

Owner-present: Mac install, node-pty PTY, status and MCP smoke on a real Mac.

VERDICT: GO N15 VABES-MAC-BOOTSTRAP-1119 cceaabc224a57855b37f481444a693049bd05dc3
