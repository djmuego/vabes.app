# HERDR-CHAT-1 — independent review (Cursor K)

**Subject branch:** `claude/HERDR-CHAT-1` @ `67cec5f2`  
**Diff reviewed:** `git -C D:\project\vabes.app\.worktrees\claude-herdr-chat diff 069d3428..67cec5f2` (426 insertions, 8 deletions, 9 files)  
**Base:** `claude/AUTOSTART-1` @ `069d3428`  
**Spec:** `Obsidian/50 Спеки/HERDR-CHAT-1 — агенты Herdr в виде чата.md`  
**Reviewer:** Cursor K (read-only; live board untouched)

## VERDICT: **GO**

0 CRITICAL · 0 HIGH · 3 MEDIUM · 2 LOW (none block merge/apply of this branch)

---

## CRITICAL

*(none)*

---

## HIGH

*(none)*

---

## MEDIUM

1. **Hub embed builder drift (pre-existing, still true after this branch)** — `tools/build-chats-hub.mjs` does not reproduce the full `app/index.html` Chats embed; a blind rebuild would drop agent wiring and ~1265 lines. Claude READY note 2026-12-10T03:59:13. **Risk:** future maintainer edits only `chats-hub.mjs` and runs the builder. **Mitigation in branch:** parity test in `app/lib/herdr-agents-ui.test.mjs:372-386` asserts identical Agents-tab markup in `chats-hub.mjs` and `index.html`; runtime glue (`syncChatsAgents`, tab click allow-list, `planningComposeUiLock`) correctly lives only in `index.html` (expected for current architecture).

2. **`GET /api/herdr/pane` omits explicit `cors(req, res)`** — `app/monitor.mjs:1928-1933` uses `denyUnlessTokenRoute` only (unlike `/api/lane` which calls `cors` first). **Mitigation:** `denyUnlessTokenRoute` → `authorizeLocalRequest` (`app/lib/local-request-auth.mjs:36-52`) enforces loopback host, page token, and allowed local Origin before handler runs; matches other token-gated routes (`/api/plan`, `/api/report.pdf`). Acceptable for spec «токен страницы и локальный Origin».

3. **`apply-vabes-ui.ps1` idempotence is section-based, not content-hash** — `tools/herdr/apply-vabes-ui.ps1:9-12` exits 1 if `[ui.sidebar.agents]` or `[ui.sidebar.spaces]` already exists, even if content differs. **Mitigation:** timestamped backup on first run (`:14-17`); owner can restore `.bak-*`. Document in apply flow.

---

## LOW

1. **`herdr-agents-ui.js:166`** — disconnect handler calls `clearInterval(view?.host === host ? view.timer : 0)`; clearing interval `0` is a no-op. Harmless.

2. **Poll interval not paused when tab hidden** — `onScreen` (`herdr-agents-ui.js:137-138`) stops polls when the Agents panel is off-screen; global `/api/status` still ticks `syncChatsAgents()` from `index.html` (list refresh only). Spec allows 2 s poll while tab open; acceptable v1.

---

## Focus checklist (from REVIEW-REQUEST)

| Area | Finding |
|------|---------|
| **GET /api/herdr/pane — token** | `monitor.mjs:1929-1930` `denyUnlessTokenRoute` before read; client sends `x-loops-token` (`herdr-agents-ui.js:145`). Static test `herdr-agents-view.test.mjs:494-498`. |
| **Agent panes only** | `readHerdrAgentPane` (`herdr-agents-view.mjs:11-12`) returns 404 unless `pane` is in `agents` snapshot; spy test proves no Herdr call for owner shell pane (`herdr-agents-view.test.mjs:484-489`). |
| **Redaction** | `redactPaneLine` + `maskSecrets` on server (`herdr-agents-view.mjs:57`, `monitor.mjs:1932`); fixture masks Bearer token (`herdr-agents-view.test.mjs:478-481`). |
| **XSS** | User/agent strings go through `esc()` in list and transcript (`herdr-agents-ui.js:14,40,54`); dedicated test `herdr-agents-ui.test.mjs:433-439`. |
| **Interval / listener leaks** | `sync()` clears prior `setInterval` on new host (`herdr-agents-ui.js:161-166`); `mount()` runs once per host; fake-DOM tests cover outage refeed and send/pane-switch (`herdr-agents-ui.test.mjs:407-431`). |
| **chats-hub.mjs vs index.html** | Agents tab + section markup aligned (test above); embed-specific JS only in `index.html` by design. |
| **apply-vabes-ui.ps1** | Backup before write, refuses duplicate sidebar sections, preserves owner `ui.*` keys (`:21-30`), UTF-8 without BOM (`:33`), optional `-NoReload`. Script not executed in this review. |

---

## Tests run (reviewer)

```
node --test app/lib/herdr-agents-ui.test.mjs app/lib/herdr-agents-view.test.mjs
```

11/11 pass (worktree `claude-herdr-chat` @ `67cec5f2`). Full `npm test` not run (review-only scope).

---

## Apply note (not executed)

Per BOARD: owner-present apply via `.tmp/herdr-chat-1-apply.mjs` then `launch/restart-server.ps1` when GO and owner lifts night «живое табло» restriction. **Не установлено, ставится только по GO владельца.**