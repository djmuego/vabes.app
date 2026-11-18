# rc-aud-4 integrator commits — review (Cursor-A, ruling 66)

**Verdict:** GO

**Candidate:** `release/rc-aud-4-cand-r2` @ `1e7ab83a0adea50602ddb43cd58f97e9513c8ca8`  
**Review worktree:** `_review-A` detached @ `1e7ab83…`  
**Commits reviewed:** `d28a6886…`, `cea305287e693cde782fb93e233531abeea6d548`, `1e7ab83a0adea50602ddb43cd58f97e9513c8ca8`

## Summary

| Commit | Subject | Verdict | Notes |
|--------|---------|---------|-------|
| `d28a688` | FIX-RC4-GATE-STUBS (integrator copy) | GO | Byte-identical to reviewed `befa1bc…`; test file only; no assertion change; 9/9 host-gate cases green |
| `cea3052` | FIX-PPL-PARITY cherry-pick | GO | `git patch-id` matches `9e27159…` (GO on BOARD); same diff as reviewed branch |
| `1e7ab83` | Regenerate `VABES_CHATS_HUB` embed | GO | Three `app/index.html` hunks trace to CHATS-HUB-RECONCILE sources; parity byte-for-byte |

**Process (not blocking apply):** `d28a688` duplicated `befa1bc` instead of merging that branch (ruling 66, 67). `cea3052` landed before the FIX-PPL-PARITY GO line; content matches the reviewed head. `befa1bc` remains unmerged on its branch.

---

## 1. `d28a688` — vm context stubs

| Check | Result |
|-------|--------|
| `git show --stat` touches only tests | `app/lib/monitor-host-gate-routes.test.mjs` only (+19/−1) |
| Assertion lines unchanged | No `assert.` hunk in diff (imports + `buildContext` stubs + `path.existsSync`) |
| 403 foreign-Host cases | 9/9 pass @ `1e7ab83` |
| Stubs match merged handler identifiers | `conversationApiEnabled`, `CONV_API_PATHS`, `handleConversationApi`, `handleDiagnosticsApi`, `statusCache`, `loopLag`, `RESTART_LEDGER`, `handleMonitorProjectCleanupApi`, `projectCleanup`, `annotateStatic`, `chatTerminalAsset`, `chatWorkspaceSettings`, `owlBrain`, `vabesMcpHost`, `os`, `process` — aligned with AUD-03 / AUD-16 / AUD-06·07 routes in `monitor.mjs` slice |
| Same as `befa1bc` | `git diff befa1bc d28a688` empty |

## 2. `cea3052` — FIX-PPL-PARITY

| Check | Result |
|-------|--------|
| `git patch-id` vs `9e27159` | `167edc1589a65ce1f5a5aea25d02a4b161d47cb3` (both) |
| Files | `app/lib/project-plan-launch-embed-parity.test.mjs`, `tools/build-project-plan-launch.mjs` |
| Reviewed GO head | `9e271598712e67c444b6374f3240713e6ca8fad0` on `cursor/PPL-RECONCILE` |

## 3. `1e7ab83` — `app/index.html` (`10c8ab5` → `1e7ab83`)

| Hunk | Source task | Effect |
|------|-------------|--------|
| Remove duplicate `chats-browser-frames` row with inline `annotate-bridge` snippet after browser note form | CHATS-HUB-RECONCILE | Duplicate removed; canonical hint lives at `app/lib/chats-hub.mjs:693` (`data-browser-bridge-hint hidden`) |
| Remove `<p class="chats-terminal-cycle-hint">…</p>` inside terminal cycle bar | CHATS-HUB-RECONCILE | Hint removed from embed (CSS rule remains; UI string dropped per reconcile) |
| Remove inlined `clipPlanningHistoryText` / `clipPlanningHistoryRows` helpers above `planningContextRows` | CHATS-HUB-RECONCILE | Embed matches `app/lib/planning-context.mjs` import from `owl-api-transport.mjs` |

`build-chats-hub` parity @ `1e7ab83`: **pass** (temp index, byte-for-byte).

No hunk changes page behavior without a merged source behind it.

---

## Tests (`_review-A` @ `1e7ab83`, default parallel)

| Run | Result |
|-----|--------|
| Full suite `cd app; node --test --test-reporter=tap` | 1572 tests; **1568 pass / 0 fail / 4 skip** |
| `monitor-host-gate-routes.test.mjs` | 9/9 |
| `project-plan-launch-embed-parity.test.mjs` + `chats-hub-embed-parity.test.mjs` | 2/2 |

TAP: `.worktrees/_review-A/.tmp/audit/d1-rc4-integrator-suite.tap`