# AUD-17A — review 3 (cross-review)

Branch `cursor/AUD-17A`, base `bb91064e7fc049f3a7dc2c160baad167c2cacc8b`, head `e3238ef2c4de557d49620250ce386c34c493536f`. Reviewer: **Cursor-A** (did not implement). Checklists: `AUD-17A-review-1.en.md`, `AUD-17A-review-2.en.md`.

**Verdict: GO-with-notes** — review-1 blockers remain fixed on this head; scope is clean; tests and control failures match. Remaining FIX items are inventory-report polish only (stale metric, copy-paste owner commands).

## Diff scope

`git --no-optional-locks diff --name-status bb91064..e3238ef`: 11 added paths only (modules, tests, `tools/cleanup-inventory*.ps1`/cli, evidence). No coordination files, `app/index.html`, `app/monitor.mjs`, `launch/*`, or lane runners. Worktree porcelain clean.

## Scope / tests matrix

| Item | Status | Evidence |
|------|--------|----------|
| 1 Inventory tool (read-only, PS 5.1) | **done** | `tools/cleanup-inventory.ps1`; batch classify via `cleanup-inventory-classify-cli.mjs` |
| 2 Live run + class totals | **done** | Evidence `cleanup-inventory-20261114-1909.*` (READY line) |
| 3 O-08 | **done** | Lane runner out of scope; `agent-worktree-path.mjs` + test; patch in evidence |
| 4 `disk-guard.mjs` | **done** | Pure reducer + projection; Node 24 and 22.14 |
| 5 `escalation-ledger.mjs` unwired | **done** | Wiring diff in evidence; no `monitor.mjs` edit |
| R1 FIX 1–6 (review-1) | **done** | Confirmed vs review-2 matrix; `_clearForTests` absent |
| Task tests | **done** | 16/16 focused (Node 24); disk-guard 5/5 (Node 22.14) |
| Owner MD completeness | **partial** | Sections present; stale GB/scope and verbatim launch commands remain (FIX below) |

## BLOCKER

None.

## FIX

**FIX 1 — `staleClean5d.gb` and section header scope**

- **Where:** `tools/cleanup-inventory.ps1` ~181–185, ~311–312.
- **Symptom:** `$staleCleanGb` uses `Measure-Object -Property sizeGb` on hashtable rows (PS 5.1 → sum 0). Filter is `class -eq 'removable'` only; review-1 asked for **all clean** linked worktrees stale ≥5d, not removable-only.
- **Fix:** Sum with `foreach` + `[double]$w.sizeGb`; widen filter to `dirty -eq $false` and `lastWrite < fiveDaysAgo`; adjust MD heading to match.
- **Acceptance:** JSON `staleClean5d.gb` matches row sum; MD line matches architect wording.

**FIX 2 — Copy-paste owner cleanup commands (task scope §1)**

- **Where:** MD tail (`## Owner notes`).
- **Symptom:** Describes `tools\disk-cleanup.ps1` but omits full `powershell -NoProfile …` lines with canonical `D:\project\vabes.app\` paths (dry run and `-Apply`).
- **Fix:** Append both commands verbatim after the narrative note.
- **Acceptance:** Owner can copy lines without editing paths.

## Notes (non-blocking)

- Review subsection GB (`reviewClean` / `reviewDirty`) now summed with `foreach` (lines 268–273); review-2 subsection symptom does not reproduce on current source.
- `_aud-probe` in `removable` is expected while the audit control worktree exists.

## Tests (reviewer-run, 2026-11-14)

| Suite | Node | Result |
|-------|------|--------|
| `agent-worktree-path`, `cleanup-inventory-classify`, `disk-guard`, `escalation-ledger` | 24.20.0 | **16 pass / 0 fail** |
| `disk-guard` | 22.14.0 | **5 pass / 0 fail** |
| Full `app` (`node --test --test-reporter=tap`) | 24.20.0 | **1344 tests, 1323 pass, 20 fail, 1 skip** |
| vs control `probe-app-1114-fail.txt` | — | **20/20 names match** (+16 tests, 0 new failures) |

## What's done well

- Strict slice boundaries: pure modules and a read-only inventory with batch classification.
- Open-claim regression tests and primary excluded from class totals.

---

Signed **Cursor-A**