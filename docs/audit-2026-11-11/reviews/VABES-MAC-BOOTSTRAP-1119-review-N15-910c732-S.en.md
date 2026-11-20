# N15 VABES-MAC-BOOTSTRAP-1119 — review at 910c732f29172180b9ca0a45174a2a616cfd8eb5 (Lane-S)

Base `5f97c9c01271607285f67fd26a45d0251ef41116`. Standard form (row is not STRONG), offline, `.worktrees/_review-B`, HEAD verified.

## Scope table (contract of `evidence/VABES-MAC-BOOTSTRAP-1119.en.md` -> code)

| Contract item | Where | Result |
|---|---|---|
| 1. `VABES_LANES_FILE` override, default `app/lanes.json` | `app/lib/monitor-lanes-path.mjs:3-10`, `app/monitor.mjs:74` | Met. No other non-test reader of `lanes.json` exists in app/tools/launch/MCP, so the override is complete. |
| 2. zero-lane fixture, scratch paths for logs, registry, owl dir, telegram, pult, locks | `tools/vabes-mac-bootstrap.mjs:99-156` | Met. Fixture has `locks` (3 monitor reads of `cfg.locks.*`; the two lock files are absent -> `readText` returns null, safe), `apps: []`, `disk: '/'`. |
| 2. foreground, `process.execPath`, inherit, stop only own child, no browser/daemon/provider | `:166-188`, `:218-232` | Met. |
| 2/3. busy healthy port refused without touching its owner | `:175-180` | Met; probe only does `GET /api/status`. |
| 4. no edit of `app/lanes.json` or lockfile | diff stat | Met (6 files, none of them). |
| 3. live status / MCP / PTY smoke | evidence note, last bullet | Honestly left owner-present on a Mac. Not claimed. |

Non-blocking: the fixture has no `claudeProjectsDir`, so a smoke monitor reads the real `~/.claude/projects` (read-only, `monitor.mjs:1107`). Point it at a scratch dir in the fixture. The evidence section is still titled "N15 Lane-K candidate (WIP)" and the commit is `WIP N15`; retitle at the next head.

## Tests run (own worktree, Node 24.20.0, HEAD 910c732)

- Focused `monitor-lanes-path.test.mjs` + `vabes-mac-bootstrap.test.mjs`: 9/9.
- Whole app suite inside `app\` in the machine slot: 1574 tests / 1570 pass / 0 fail / 4 skip = 0 net-new vs the empty control list (`probe-app-2200-fail.txt`).

## Mutations (each reverted)

| # | Mutation | Result |
|---|---|---|
| M1 | `app/monitor.mjs`: use `path.join(here,'lanes.json')` again (override unwired) | **survives 9/9** |
| M2 | drop `assertDarwin(platform)` from `launchMonitorForeground` | **survives 9/9** |
| M3 | drop busy-port refusal | caught (1 fail) |
| M4 | drop `VABES_LANES_FILE` from smoke env | caught (2 fail) |
| M5 | helper ignores the env var | caught (1 fail) |

## Blockers (both test-only; product code is correct)

1. **B1 — the one thing the task exists for is untested.** Nothing proves `app/monitor.mjs` calls `resolveMonitorLanesFile`; reverting the line leaves everything green, and the smoke monitor would silently load the owner's real `app/lanes.json` (20 lanes) instead of the zero-lane fixture. Add a test (e.g. in `monitor-lanes-path.test.mjs`) that reads `app/monitor.mjs` and asserts it contains `resolveMonitorLanesFile(here)` and no `path.join(here, 'lanes.json')` (importing the monitor starts a server, so a source assertion is the cheap form).
2. **B2 — "launch is darwin-only" is untested at the launch function.** Add one test: `launchMonitorForeground({ layout, platform: 'win32', probe: async () => null, spawnImpl: () => { throw new Error('should not spawn'); } })` rejects with `/macOS/`.

Both fixes are a few lines each; no product change needed. After them: GO expected.

Owner-present, unchanged: locked `npm ci`, `node-pty` build and real PTY spawn on Intel and Apple silicon, `GET /api/status` on the smoke board, one read-only MCP `vabes_board_status`, clean stop.

VERDICT: NO-GO (two test-only blockers B1-B2; suite 0 net-new)
