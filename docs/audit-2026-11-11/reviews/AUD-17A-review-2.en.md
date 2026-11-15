# AUD-17A — review 2 (cross-review)

Branch `cursor/AUD-17A`, base `bb91064e7fc049f3a7dc2c160baad167c2cacc8b`, head `e3238ef`. Reviewer: **Cursor-A** (did not implement). Checklist: `AUD-17A-review-1.en.md`.

**Verdict: GO-with-notes** — review-1 blockers are addressed (batch classify, primary excluded, owner sections, open-claim logic, tests). Source-only slice is scope-clean. Remaining gaps are report aggregates and one acceptance wording item; safe to apply without a third rework pass if the owner accepts the notes.

## Diff scope

`git --no-optional-locks diff --name-status bb91064..e3238ef`: 11 added files only (`app/lib/*` modules + tests, `tools/cleanup-inventory.ps1`, `tools/cleanup-inventory-classify-cli.mjs`, evidence). No `BOARD.md`, `app/index.html`, `app/monitor.mjs`, `launch/*`, `tools/*-loop/*`, or lane runners. Worktree `.worktrees/cursor-AUD-17A` at `e3238ef`: porcelain clean.

## Scope / tests matrix (task + review-1)

| Item | Status | Evidence |
|------|--------|----------|
| 1 Cleanup inventory tool (read-only, PS 5.1) | **done** | `tools/cleanup-inventory.ps1` (340 lines): worktree list, robocopy sizing, porcelain, tip/BOARD/lane/claim via batch classifier |
| 2 Run once live, class totals in report | **done** | `.tmp/cleanup-inventory-20261114-1909.{md,json}`, 142.7 s; removable 6/1.18 GB, review 172/16.47 GB, keep 39/5.96 GB (linked only); primary 28.4 GB separate |
| 3 O-08 path bug | **done** | Evidence: lane runner out of scope; `app/lib/agent-worktree-path.mjs` + test; proposed prompt patch documented |
| 4 `disk-guard.mjs` pure module | **done** | `readDiskFree`, `reduceDiskAlerts`, `diskStatusProjection`; tests pass Node 24 and 22.14 |
| 5 `escalation-ledger.mjs` + wiring diff only | **done** | Module + tests; wiring diff in evidence; no `monitor.mjs` edit |
| R1 FIX 1 — tool classifies end-to-end | **done** | Single `Invoke-BatchClassify`; 1909 run not all-`review` (contrast 1732/1828) |
| R1 FIX 2 — primary out of class totals | **done** | MD + JSON `primary` block; linked sum ~23.61 GB |
| R1 FIX 3 — owner-usable Markdown | **partial** | Sections present (removable, review split, keep+reason, top 20, stray, vibes, .tmp); subsection **aggregate GB lines wrong** (see FIX 1); stale metric scope narrowed (FIX 2); missing explicit copy-paste cleanup commands (FIX 3) |
| R1 FIX 4 — open claims | **done** | `parseOpenClaims` + two tests (`closed CLAIM` / open `CLAIM`) |
| R1 FIX 5 — one classifier call | **done** | One Node batch via `cleanup-inventory-classify-cli.mjs` |
| R1 FIX 6 — no deletion in product module | **done** | `_clearForTests` removed from `escalation-ledger.mjs` |
| Task tests (threshold, disk, ledger, classifier fixture) | **done** | 16/16 focused on Node 24; disk-guard 5/5 on Node 22.14 |

## BLOCKER

None.

## FIX

**FIX 1 — Markdown subsection and stale GB aggregates show 0**

- **Where:** `tools/cleanup-inventory.ps1` ~268–274 (`$rcGb`, `$rdGb`), ~184 (`$staleCleanGb` via `Measure-Object -Property sizeGb`).
- **Symptom:** `cleanup-inventory-20261114-1909.md` headers `Clean, tip not preserved elsewhere (159 / 0 GB)` and `Dirty (13 / 0 GB)`; JSON `staleClean5d.gb: 0` for count 4. Per-row GB and top-level class totals are correct (JSON review clean slice sums to ~14.39 GB manually).
- **Fix:** Sum with the same loop pattern as class totals (`foreach` + `[double]$w['sizeGb']` or `sizeGb` on ordered hashtables); do not use `Measure-Object -Property` on hashtable rows in PS 5.1.
- **Acceptance:** Regenerated MD shows non-zero subsection GB matching JSON; `staleClean5d.gb` matches sum of stale rows.

**FIX 2 — Stale worktree line scope (review-1 §3 item 6)**

- **Where:** `tools/cleanup-inventory.ps1` ~181–185, MD §“Stale clean worktrees”.
- **Symptom:** Metric counts only `removable` worktrees stale ≥5 days, not all **clean** linked worktrees regardless of class.
- **Fix:** Filter `dirty -eq $false` and `lastWrite < fiveDaysAgo` on linked rows; report count and GB (optionally note how many are already `removable`).
- **Acceptance:** One MD line matches architect wording from review-1 FIX 3.

**FIX 3 — Exact owner cleanup commands (task scope §1 output)**

- **Where:** MD tail after inventory sections.
- **Symptom:** Owner notes mention `tools\disk-cleanup.ps1` but not copy-paste commands.
- **Fix:** Add lines e.g. `powershell -NoProfile -ExecutionPolicy Bypass -File D:\project\vabes.app\tools\disk-cleanup.ps1` and the `-Apply` variant after review.
- **Acceptance:** MD includes both commands verbatim.

## Notes (non-blocking)

- `_aud-probe` appears in `removable` (clean, baseline tip) — correct per rules; owner should not remove it while audit control worktree is in use.
- Class counts shifted vs review-1 architect snapshot (e.g. keep 39 vs 98) because BOARD/claims/time moved; not a defect.
- Primary checkout is dirty in the 1909 JSON; inventory is read-only and did not change `HEAD` (evidence: `0c16839…` unchanged).

## Tests (reviewer-run)

| Suite | Node | Result |
|-------|------|--------|
| `agent-worktree-path`, `cleanup-inventory-classify`, `disk-guard`, `escalation-ledger` | 24.20.0 | **16 pass / 0 fail** |
| `disk-guard` | 22.14.0 | **5 pass / 0 fail** |
| Full `app` (`node --test --test-reporter=tap`) | 24.20.0 | **1344 tests, 1323 pass, 20 fail, 1 skip** |
| Control baseline failures | — | **20/20 names match** `D:\project\vabes.app\.tmp\audit\probe-app-1114-fail.txt` (+16 new tests from this branch, 0 new failures) |

## Inventory evidence

- End-to-end: committed script → `cleanup-inventory-20261114-1909.*` (log reference in evidence).
- Before/after safety (from evidence): worktree list lines 218→218; stash 5→5; `.worktrees` folder count 216→216; primary `HEAD` unchanged.

## What's done well

- Clean module boundaries: pure classifier with BOARD parsing and batch CLI; inventory script stays orchestration-only.
- Review-1 rework directly targets architect findings with tests for open-claim regression.
- No scope creep into server, UI, or lane runners.

---

Signed **Cursor-A**