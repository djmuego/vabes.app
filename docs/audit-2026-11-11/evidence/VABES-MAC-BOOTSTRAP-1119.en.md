# VABES-MAC-BOOTSTRAP-1119 — N14 portable launch plan

Status: plan only. No product files, package installs, process launches, cycles, deployment, or macOS test were performed in this Lane-C iteration.

## Exact starting ref

- Repository from the queue: `djmuego/vabes.app`.
- Use `baseline/primary-20261118-2200` at `5f97c9c01271607285f67fd26a45d0251ef41116` as the current N15 starting ref. The local remote-tracking ref `origin/baseline/primary-20261118-2200` resolves to that exact SHA; the commit is dated 2026-11-18 22:00 +08. It is the queue's current baseline and has the recorded control result of 1,572 tests, 0 failures and 4 skips.
- The local `origin/main` is `f8f85d5870db02201e1741593247ce463100a945`, dated 2026-11-01, and is the selected baseline's parent. It is an older repository state, not the launch target. The scoped diff from that parent to the baseline changes `app/monitor.mjs`, the Windows launch chain, `tools/gate.ps1`, and root package metadata/lockfile; the inventory also reports 104 changed files across the requested `app/monitor.mjs`, `launch`, `package.json`, lockfile and `tools` scope.
- Do not choose `release/rc-aud-5-cand` (`b1e9cdebddd7334c16ff50525d1d42e972810712`) as the N15 base yet: it has a READY line but no independent candidate VERDICT on BOARD. If the baseline changes before N15 claims the row, re-read the queue and use the then-current baseline.
- This turn confirmed the local remote-tracking refs only. A live GitHub fetch was not available in this review session. N15 must clone/fetch the named baseline branch and assert `git rev-parse HEAD` equals the full SHA before relying on it; if the branch is not retrievable, stop and request a published exact ref from the architect rather than silently using `main`.

Reproduction on a network-enabled owner machine, outside this lane iteration:

```sh
git clone --single-branch --branch baseline/primary-20261118-2200 https://github.com/djmuego/vabes.app.git vabes-mac-smoke
cd vabes-mac-smoke
git rev-parse HEAD
```

The final command must print `5f97c9c01271607285f67fd26a45d0251ef41116` for this plan's pinned ref.

## Portability findings at the pinned ref

| Area | Exact finding | N15 consequence |
| --- | --- | --- |
| Node and install metadata | `package.json` is version 7.3.2 and requires Node `>=24`; it pins `node-pty` 1.1.0. The root `package-lock.json` says version 7.2.1 and Node `>=22`; `node-pty` has an install script. | Keep the existing lockfile for the first candidate. Treat a successful locked install on each architecture as an acceptance gate; the metadata mismatch is unresolved here, not evidence that installation fails. Do not reuse `node_modules` across Windows, Intel and arm64. |
| Monitor configuration | `app/monitor.mjs` reads `app/lanes.json` directly at import. There is no `VABES_LANES_FILE` override. `LOOPS_MONITOR_PORT`, `LOGS_ROOT`, `LOOPS_MONITOR_LOG`, `VABES_PROJECTS_FILE` and `VABES_OWL_DIR` are supported; `.tmp` remains inside the checkout. The server binds only to `127.0.0.1`. | Add a narrowly scoped lanes-config path override with the current `app/lanes.json` default unchanged. Run from a disposable clone, on a dedicated port, with all mutable paths under one scratch directory. |
| User and project state | The pinned `app/lanes.json` has 20 lane records and five project records, with Windows-style path fields. When `telegramDir` is absent, Telegram state falls back under the user home; when `pult` is absent, the monitor defaults to `D:\project\_ПУЛЬТ`. | Generate a zero-lane/zero-project fixture and explicitly set its `telegramDir`, `pult`, registry, owl directory, logs and monitor log to scratch paths. Never copy the owner's live lane/project/Telegram configuration or credentials. |
| Windows startup and control | `launch/start-monitor.ps1` finds Windows Cursor paths, resolves a Windows Node path, starts hidden, polls port 7090 and opens Edge. Restart/watchdog/autostart and `tools/gate.ps1` use PowerShell, WMI/CIM, Task Scheduler or Windows utilities. `app/monitor.mjs` also has Windows-specific process inspection and PowerShell/CMD launcher and stop branches for configured lanes. | Leave the Windows scripts and defaults untouched. The Mac entry point must invoke Node directly, must not open a browser, and must not offer Windows launchers as working. An empty fixture prevents lane launch. A busy port must fail without signaling or killing the process that already owns it. |
| Machine slot | The lane's heavy-job slot is an external Windows PowerShell script at `D:\project\AI-Assistant-Luna\tools\machine-slot.ps1`; it is a review/test coordination tool, not a Vabes runtime dependency. | Do not include it in the Mac installer or launch path. Any Windows suite/gate still follows the lane's slot rule. Mac smoke remains an owner-present platform check. |

Source locations inspected: `package.json:3-21`; `package-lock.json:3-19,1267-1275`; `app/monitor.mjs:73-91,1049-1057,1263,1804`; `launch/start-monitor.ps1:40-100`; `launch/restart-server.ps1:19-99`; `launch/resolve-node.ps1:26-39`; `launch/board-watchdog.ps1:93-169`; `tools/gate.ps1:8-37`.

The earlier N14 note referred to `tools/vabes-mac-preflight.mjs`, but this helper is absent from the pinned tree and no local commit found by `git log --all -- tools/vabes-mac-preflight.mjs` contains it. Treat its earlier local checks as preliminary only; N15 must add the reviewed helper to its branch or remove the reference.

## Intel and Apple silicon prerequisites

- **Intel Mac:** use an x64 Node 24 binary in a native x64 terminal; verify `uname -m` and `process.arch` both report `x64`. Use a fresh checkout and freshly installed dependencies for this architecture.
- **Apple silicon Mac:** use an arm64 Node 24 binary in a native arm64 terminal; verify `uname -m` and `process.arch` both report `arm64`. Use a separate checkout and dependency install. Do not reuse x64 dependencies under Rosetta as the arm64 install.
- The pinned `node-pty` package is native and runs an install script. Its upstream README says Xcode is needed to compile it; node-gyp's macOS prerequisites are supported Python and Xcode Command Line Tools (`clang`, `clang++`, `make`). Validate an actual PTY spawn on each available architecture; successful package import alone is insufficient. See [node-pty README](https://github.com/microsoft/node-pty/blob/main/README.md) and [node-gyp README](https://github.com/nodejs/node-gyp/blob/main/README.md).
- The lane did not install Node, Xcode tools or npm packages. The owner or an authorized Mac maintainer supplies those prerequisites before the owner-present smoke.

## Smallest N15 candidate contract

1. Add a `VABES_LANES_FILE` override in `app/monitor.mjs`; retain `app/lanes.json` as the default so Windows startup behavior stays unchanged.
2. Add a small Node-only bootstrap and its focused tests. It should validate a scratch root and a dedicated port, write a zero-lane/zero-project fixture, set `LOOPS_MONITOR_PORT`, `LOGS_ROOT`, `LOOPS_MONITOR_LOG`, `VABES_PROJECTS_FILE` and `VABES_OWL_DIR` into scratch, and set fixture `telegramDir` and `pult` there too. It should launch the monitor in the foreground using `process.execPath`, inherit output, and stop only its own child on Ctrl-C. No background daemon, PID-wide kill, browser auto-open, Windows script, provider call, credential import or cycle start.
3. Keep the first smoke read-only: `GET /api/status` on `127.0.0.1:<dedicated port>` must show the fixture and zero lanes. A second launch against the occupied port must exit and leave the first process untouched. Issue one local read-only MCP `vabes_board_status` request against the smoke board; make no model/provider request. Separately spawn one short `/bin/sh` PTY fixture, verify its output/exit and clean up that child.
4. Do not edit `app/lanes.json` or replace the lockfile to silence the metadata mismatch. If the exact locked install fails, capture the failure and submit any lockfile correction as a reviewed N15 change.
5. After the isolated zero-lane checks, the owner may accept one disposable test cycle on the Mac. Record exact commit, macOS version, architecture, Node/npm versions, locked-install result, status/MCP/PTy results and clean stop. Keep live owner configuration and release/publishing outside this candidate.

## N14 completion boundary

This is a source-backed launch plan for the pinned baseline, not a portable launch implementation. No Mac hardware was available in this iteration; no claim is made that npm install, Node-PTY compilation, monitor startup or a real cycle works on Intel or Apple silicon. The live GitHub branch must still be fetched at the exact SHA before N15 begins its platform acceptance.