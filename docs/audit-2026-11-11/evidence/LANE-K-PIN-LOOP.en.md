## Кратко для владельца (≤8 строк)

1. Цепочка «*-PIN» не прописана в `.dispatch` и не в манифесте STATE-GUARD — её порождают два тестовых harness-файла плюс итерации lane K.
2. После каждого READY в тест добавляется константа SHA предыдущего коммита; следующий коммит без нового pin не проходит ancestry/mutation-guard.
3. Ревьюер в READY — Codex (lane C); пока C недоступен, очередь не закрывается, K продолжает self-pin и тратит лимит Cursor.
4. На BOARD: 37 READY с `STATE-GUARD-JSON-BOARD-AUTH-*-PIN` (1× 2026-11-11, 36× 2026-11-14); в `loop.log` — 34 IMPLEMENT *-PIN (33× 14-го).
5. С 2026-11-14 ~14:08–17:39 — 54 итерации loop, из них 36 задач STATE-GUARD (33 pin); 39 коммитов от первого pin (`a55b5ad`) до HEAD worktree.
6. Тот же паттерн на ветке `cursor/W89-LIVE-LIFECYCLE-r4` (composite *-PIN в BOARD и loop.log 2026-11-11).
7. Минимальный выход: заморозить ancestry на последнем **проверенном** stack-SHA, убрать per-HEAD pin-тесты; guard (ветка, чистый worktree, bundle) сохраняется.
8. Пока очередь пуста и единственная «работа» — pin HEAD при down C → `RESULT: IDLE`, одна NOTE на BOARD, без новых *-PIN.

---

# LANE-K-PIN-LOOP — evidence report

Read-only audit · evidence collected 2026-11-15 · actor Cursor-A.

## 1. Where does the “every READY needs a follow-up pin task” rule come from?

| Source | Finding | Evidence |
|--------|---------|----------|
| `tools/cursor-loop/lane-k-prompt.md` | Requires a **deliberate-mutation** test and a **clean full-SHA READY** (lines 17–18). Does **not** name per-commit ancestry pins or `*-PIN` task IDs. | `D:\project\vabes.app\tools\cursor-loop\lane-k-prompt.md:17-18` |
| `.dispatch/START-HERE.en.md` | Manifest-first routing; no pin-after-READY rule. | `D:\project\vabes.app\.dispatch\START-HERE.en.md:16` (no pin/ancestry match in file) |
| `.dispatch/runtime-task-index.json` | `STATE-GUARD-JSON-BOARD-AUTH` `next` still describes adding an **isolated malformed-BOARD** wire test (stale vs branch reality). No “pin current HEAD”. | `D:\project\vabes.app\.dispatch\runtime-task-index.json:449-456` |
| `plans/state-guard-json-board-auth-for-cursor.en.md` | No pin / ancestry chain language (grep empty). | — |
| **The two test harness files** | **Primary driver:** each pin slice appends a `CLEAN_READY_<short>-SHA` constant, adds it to ancestry loops and paired `mutation guard` / `deliberate mutation` tests that **hard-code that commit**. The **next** K commit changes HEAD; tests then **require** another pin slice to add the new SHA. Lane K interprets failing/stack work as the next bounded task (iteration log: “отдельный pin текущего HEAD”, cited in audit prompt `LANE-K-PIN-LOOP-report.en.md:7`). | Composite constants `D:\project\vabes.app\.worktrees\loops-main\app\lib\state-guard-json-board-auth-composite-review-gate.test.mjs:16-51`, ancestry loop `:65-114`, latest pin guard `:616-627`; clean-ready `state-guard-json-board-auth-clean-ready.test.mjs:13-49`, ancestry `:143-149` |

**Conclusion:** The self-feeding rule is **emergent** from harness tests + lane K’s mutation/READY habit and agent planning, **not** from dispatch manifests or lane-k-prompt pin wording.

## 2. What do the two test files check? Can checks pass without pinning every branch HEAD?

### `state-guard-json-board-auth-composite-review-gate.test.mjs`

- **Branch/worktree hygiene:** `HEAD` on `cursor/STATE-GUARD-LOOPS-MAIN`, full 40-hex SHA, empty `git status` (`:53-63`).
- **Ancestry:** `git merge-base --is-ancestor <fixed-sha> HEAD` for a **growing list** of stack + pin SHAs (`:65-114`).
- **Integration:** spawns clean-READY test file (`:116+`).
- **Mutation guards:** For **each** appended pin SHA, asserts the constant appears in source and breaks if removed (e.g. `:616-627` for `4776ed4…`).

### `state-guard-json-board-auth-clean-ready.test.mjs`

- **Bundle manifest** length and file existence (`:52-67`, `:100-102`).
- **READY candidate:** branch name, **any** valid 40-char `HEAD`, clean tree (`:75-85`) — does **not** assert `HEAD ===` a pinned constant.
- **Ancestry + cross-file pin strings** for the same growing SHA list (`:115-149` and many following tests).
- **Focused bundle** run excluding self (`:87-98`).

### Can the guard be satisfied without naming each new HEAD?

**Yes.** Production-relevant invariants are already expressible as:

- fixed **reviewed** commits in ancestry (e.g. `92964f83`, `0cb04c16`, `0011ae80`, `969b32b`, architect-bounded slices through `deb127a6` / wire NO-GO fix), plus  
- **dynamic** checks: correct branch, clean worktree, `HEAD` matches `/^[0-9a-f]{40}$/`, and `merge-base --is-ancestor <reviewed-ceiling> HEAD`.

The **per-READY pin constants** (`CLEAN_READY_DAA3B54_SHA`, …, `CLEAN_READY_4776_SHA`) only prove the **last pin commit** is on the branch; they are not required for JSON-AUTH or monitor behavior.

## 3. Counts, dates, first task of the chain

| Metric | Value | Evidence |
|--------|-------|----------|
| BOARD `READY FOR REVIEW` … `STATE-GUARD-JSON-BOARD-AUTH-*-PIN` (all dates) | **37** | `BOARD.md` (rg count) |
| Same, **2026-11-11** | **1** | `MALFORMED-MUTATION-PIN` `BOARD.md:4518-4520` |
| Same, **2026-11-14** | **36** | e.g. `DEB127-PIN` from `BOARD.md:4550` through later pins |
| `loop.log` `IMPLEMENT STATE-GUARD-JSON-BOARD-AUTH-*-PIN` (all dates) | **34** | `tools/cursor-loop/logs/loop.log` |
| Same, **2026-11-14** | **33** | `loop.log` (rg `2026-11-14.*IMPLEMENT …-PIN`) |
| `loop.log` iterations ending **2026-11-14** | **54** | `loop.log` (rg `^2026-11-14.*iteration`) — session continues past iter 44 to **47** (`5110-PIN` at `:1561`) |
| STATE-GUARD IMPLEMENT lines **2026-11-14** | **36** (incl. `CLEAN-READY`, `MALFORMED-SHRINK`, `0CB04-ACCEPT`, pins) | `loop.log` count |
| Commits from first pin READY **`a55b5ad`** to worktree **HEAD** | **39** | `git rev-list --count a55b5ad..HEAD` in `.worktrees/loops-main` |
| **First explicit pin task** | `STATE-GUARD-JSON-BOARD-AUTH-MALFORMED-MUTATION-PIN` | `BOARD.md:4518-4520`, `loop.log` iter 67 `2026-11-11T06:41:04` |
| **2026-11-14 burst entry** | `STATE-GUARD-JSON-BOARD-AUTH-CLEAN-READY` → `DEB127-PIN` | `loop.log:1469-1471`, `BOARD.md:4547-4552` |

Audited prompt window **14:08–17:25** on 2026-11-14: **44** iterations with **>30** pin tasks — consistent with **33** pin IMPLEMENT lines through iter 44 plus overlap before/after (`loop.log:1469-1555`).

## 4. Second self-feeding pattern (other lane/branch)

**Yes — lane K on `cursor/W89-LIVE-LIFECYCLE-r4`.**

- BOARD: multiple `READY FOR REVIEW` … `W89-LIVE-COMPOSITE-*-PIN` / `W89-LIVE-CLEAN-READY-BRANCH-PIN` (e.g. `BOARD.md:4058`, `:4439-4449`).
- `loop.log` **2026-11-11**: serial `W89-LIVE-COMPOSITE-*-PIN` IMPLEMENT results (`loop.log:1403-1445`, `:1449` STATE-GUARD pin interleaved on other branch).

Same structure: composite/clean-READY harness, ancestry pin of prior READY SHA, mutation guards, Codex reviewer named in READY lines.

## 5. Smallest change to stop the chain without weakening the guard

**Intent:** Keep branch pin, clean worktree, focused bundle, and ancestry of **reviewed** stack commits; stop requiring a **new constant + mutation pair for every intermediate READY**.

**Where:** Test sources in claimed worktree (architect/owner merge policy) — `app/lib/state-guard-json-board-auth-composite-review-gate.test.mjs` and `app/lib/state-guard-json-board-auth-clean-ready.test.mjs`.  
**Not in this audit:** editing files.  
**Optional coordination (owner/architect):** one paragraph in `tools/cursor-loop/lane-k-prompt.md` forbidding autonomous `*-PIN` tasks when reviewer lane is down.

Illustrative diff (composite file; clean-ready mirror the same cap and delete redundant `CLEAN_READY_*` blocks after the ceiling):

```diff
--- a/app/lib/state-guard-json-board-auth-composite-review-gate.test.mjs
+++ b/app/lib/state-guard-json-board-auth-composite-review-gate.test.mjs
@@ -13,42 +13,8 @@ const MALFORMED_WIRE_SHA = '92964f83af03b4e9fbe564182842d3e0883c82c7';
 const WIRE_STRENGTHEN_SHA = '0cb04c16bcd04b2068acf1e9257c87985c7f9150';
 const MALFORMED_STACK_SHA = '0011ae80d05fe3cd3392b6ee58c3ba3c1d32cbc3';
 const MALFORMED_WIRE_MUTATION_SHA = '969b32b10fb45b84c03fae4b3572cb851d201299';
-const CLEAN_READY_DEB127_SHA = 'deb127a6387b6ad24121d5c0549097bfc09b3629';
-const CLEAN_READY_DAA3B54_SHA = 'daa3b54f66eb0d334c8cb3149e3d8c1b4586857e';
-…
-const CLEAN_READY_4776_SHA = '4776ed4feacc34346772fd70e8e45417acac3704';
+/** Last architect-bounded READY on stack; do not append per-iteration pin SHAs. */
+const REVIEWED_STACK_CEILING_SHA = 'deb127a6387b6ad24121d5c0549097bfc09b3629';

 test('STATE-GUARD-JSON-BOARD-AUTH composite review gate: ancestry pins malformed + wire stack', () => {
   for (const sha of [
     MALFORMED_WIRE_SHA,
     WIRE_STRENGTHEN_SHA,
     MALFORMED_STACK_SHA,
     MALFORMED_WIRE_MUTATION_SHA,
-    CLEAN_READY_DEB127_SHA,
-    CLEAN_READY_DAA3B54_SHA,
-    …
+    REVIEWED_STACK_CEILING_SHA,
   ]) {
     …
   }
 });
-
-test('mutation guard: composite gate must pin 4776ed4 5110-pin clean-READY head SHA', () => { … });
-… (remove all mutation guard pairs whose only role is the latest *-PIN commit)
```

After this, a new READY **does not** oblige another pin task for tests to pass; guards still fail if someone drops reviewed stack commits from history or runs on wrong branch/dirty tree.

## 6. Rule for lane K when the queue is empty and only HEAD-pin work remains

When `runtime-task-index.json` and BOARD show no unclaimed architect-bounded slice, no actionable NO-GO fix, and the only failing or “next” work is to append another `STATE-GUARD-*-<sha>-PIN` (or any `*-PIN` that only updates harness ancestry for the commit K just made), lane K must **not** take that slice: release any stale claim, append one BOARD line `NOTE K … IDLE: reviewer-unavailable / no new manifest slice; N pin-READY awaiting Codex`, end with `RESULT: IDLE DISPATCH-GATE` (or equivalent idle sleep per runner), and wait for lane C or an **ARCHITECT DECISION** that either reviews the existing pin backlog or resets the harness ceiling. Spending Cursor iterations on unpinned HEAD chains while Codex is down is explicitly out of policy.

---

Report path: `D:\project\vabes.app\docs\audit-2026-11-11\evidence\LANE-K-PIN-LOOP.en.md`