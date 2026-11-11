# AUD-19 — Remove machine-specific paths

Priority: P2 · Block 4 · Findings: O-06, A-08 (remainder) · Depends on: AUD-18 · Global rules: `00-README.en.md`

## Context

A scan of the snapshot of 2026-11-11 found 146 references to paths of the owner's machine in 24 non-test source and config files. Largest: `app/lanes.json` (80), `tools/disk-report.ps1` (14), `launch/start-monitor.ps1` (6), `app/monitor.mjs` (5), `launch/recover-monitor.ps1` (5), `launch/restart-server.ps1` (4), `tools/chat-dev-monitor.ps1` (4), `tools/disk-cleanup.ps1` (4), `launch/tidy-pult.ps1` (3), `app/owl-brain.mjs` (2), loop configs under `tools/*-loop/`. Typical values: `D:\project\_ПУЛЬТ`, `D:\project\tools\node\node-v24.20.0-win-x64`, `Z:\tools\node\…`, `D:\project\AI-Assistant-Luna\…`, `D:\project\PULSATORIA`, `D:\project\webmoon`, `D:\project\logs`. The commercial plan (`.business/Коммерческая поставка — упаковка, защита и общие библиотеки.md`) requires a clean-machine install; `plans/release-review/01-independent-audit.en.md` section A asks for an audit of hard-coded developer paths.

## Goal

Product code under `app/` and `launch/` contains no path of the developer's machine; every location comes from configuration or discovery, and the owner's current setup keeps working unchanged.

## Scope

1. **One resolver** `app/lib/paths.mjs`: `codeRoot`, `stateRoot` (see AUD-00 step 3), `owlDir`, `logsDir`, `projectsRoot` (from the workspace setting), `toolDirs` (list from the setting `runtime.toolDirs`, default empty). All modules ask this resolver instead of joining literals.
2. **Owner-specific data moves to data.** `app/lanes.json` is the owner's legacy lane list, not product code: load it from `<owlDir>/lanes.json` when present, fall back to the file in `app/` for this installation, and stop shipping it in a package. Do not edit its content.
3. **CLI discovery** (`wellKnownCliPaths` in `planning-architect-cli.mjs`): replace literal drive paths with: PATH, the standard per-user install locations of each CLI, and `runtime.toolDirs`. The owner's two Node folders are added to his `runtime.toolDirs` by a one-time migration note in the report (the owner applies it in Settings), not hard-coded.
4. **Launch scripts** use `launch/resolve-node.ps1` (AUD-04) and paths relative to the script; `_ПУЛЬТ` handling in `tidy-pult.ps1` and the shortcut step become optional and driven by a setting.
5. **Logs folder.** `D:\project\logs` becomes `logsDir` with default `<projectsRoot>\logs` when the projects folder is set, otherwise `<stateRoot>\logs`.
6. **Guard test**: scans `app/` and `launch/` (non-test, non-fixture) for drive-letter paths and fails on any outside an allowlist file with a reason per entry. Owner tools under `tools/` are reported, not failed.
7. **Clean-profile check** (owner-present or in a throwaway Windows user): start the board with an empty owl directory (`VABES_OWL_DIR` pointing to a temp folder) and no legacy lanes; the first-run screens appear, no error mentions a missing `D:\` path.

## Out of scope

Installer, Electron shell, macOS support, moving the owner's projects, editing loop configs of running lanes.

## Mode

IMPLEMENT in a worktree; apply in an owner-present window because lane discovery is touched.

## Tests

Resolver defaults and overrides; lanes loading order; CLI discovery with fixture folders and `runtime.toolDirs`; logs folder selection; guard test with the allowlist.

## Acceptance (PASS)

Guard test green with an allowlist of at most ten documented entries; on the owner's machine all existing projects, lanes and CLI routes are found exactly as before (compare `/api/status` project and lane keys before and after); the clean-profile start shows no path errors.

## Stop conditions

A lane or project of the owner would disappear from status after the change; a path is needed by a module under another active claim.
