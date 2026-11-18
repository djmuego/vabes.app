# AUD-08 — Chat page inventory and implementation plan

Author: **Cursor-B** · Date: 2026-11-16 (Night 2 refresh) · Mode: PLAN_ONLY / READ_ONLY · **Night baseline:** `c256383e295113b6a5f86ca2c055bd56c14e1866` (`baseline/primary-20261116-0118`, BOARD 01:19) · Prior inventory reads used live head `2f84826…` before smoke · Task: `prompts/AUD-08-chat-page-on-conversation-service.en.md`

**Ruling 59 split:** Part 1 on `cursor/AUD-08` from `c256383…` — new modules only (`chat-markdown.mjs`, `chats-conv-client.js` + tests). Part 2 on `cursor/AUD-08-r2` after `READY rc-aud-4`, cherry-pick part 1, then scope 2,3,5–10 (chats-hub / `index.html` wiring).

Implementation on the page waits for **`rc-aud-4`** candidate; merge **`AUD-07-FIX`** (`dfe5601…`) and **`CHATS-HUB-RECONCILE`** on their own bases if absent from that candidate head. **CHATS-HUB-RECONCILE** has **NO-GO** at `84775aa…` (Cursor-A 01:32: parity test mutates `app/index.html` under parallel suite) — rework before embed regen in part 2.

## Embed map (`app/index.html`)

| Marker | Lines (rc-aud-3) | Contents |
|--------|------------------|----------|
| Main inline (early) | ~1–16040, scripts before embeds | Owl shim, routing, shared planning helpers |
| `VABES_PROJECT_PLAN_LAUNCH` | 16041–20441 | Generated project/planning workspace + `renderPlanningChatsComposeDock`, chat rail templates |
| `VABES_CHATS_HUB` | 20442–23405 | `renderChatsHubPage`, sidebar/head/dock templates, voice/TTS hooks calling `/api/owl` |
| Main inline (late) | 23406–EOF | `renderChatsPage`, localStorage history, `submitProjectPlanningMessage`, event wiring |

Source of generated blocks: `app/lib/chats-hub.mjs` + related planning modules via `tools/build-chats-hub.mjs` and `tools/build-project-plan-launch.mjs` (parity tests required after regen).

## `/api/owl` client call sites (chat-related)

| File | Line(s) | Region | Role |
|------|---------|--------|------|
| `app/index.html` | 15940 | main (pre-embed) | Legacy owl slide-out shim `fetch('/api/owl')` |
| `app/index.html` | 22603 | `VABES_CHATS_HUB` | `createChatsTtsClient` architect path |
| `app/index.html` | 22802 | `VABES_CHATS_HUB` | `createChatsVoiceIntegration` request wrapper |
| `app/index.html` | 23696 | main | `loadChatsProjectsRoot` `op:'status'` |
| `app/index.html` | 23703 | main | Workspace save `op:'save'` |
| `app/index.html` | 25145 | main | **`requestPlanningOwlChatHttp`** — sole architect chat POST transport |
| `app/index.html` | 25256 | main | **`submitProjectPlanningMessage`** `op:'chat'` (primary send path) |
| `app/index.html` | 25697 | main | Board command via `op:'command'` |
| `app/index.html` | 24996, 24999 | main | Planning status / gemini test (not chat body, same transport) |
| `app/lib/planning-owl-chat-request.mjs` | 59 | library | Source embedded into planning block via build tool |
| `app/lib/chats-tts-client.mjs` | 157 | library | TTS client (duplicated in CHATS_HUB embed) |
| `app/lib/chats-voice-integration.mjs` | 15 | library | Voice send (duplicated in CHATS_HUB embed) |

Server route unchanged at `app/monitor.mjs` ~1683 (`POST /api/owl`); conversation API already at `app/lib/monitor-conversation-api.mjs` (`/api/conv/*`, gated by `chat.serviceV2`).

## Reply rendering and full-page refresh (legacy)

| Function | `index.html` line | Region | Behaviour |
|----------|-------------------|--------|-----------|
| `loadProjectPlanningMessages` | 24809 | main | Read/write `localStorage` thread history |
| `saveProjectPlanningMessages` | (near 24820) | main | Persist after each turn |
| `renderChatsPage` | 24426 | main | **Full DOM rebuild** of chats section (~63–119 ms measured in task) |
| `renderChatsHubPage` | 21926 (embed) | `VABES_CHATS_HUB` | Hub shell + thread list markup |
| `renderPlanningChatsComposeDock` | 19992 (source in embed) | `VABES_PROJECT_PLAN_LAUNCH` | Compose UI |
| `template.innerHTML=render(...)` | 23797 | main | Orchestrator / transcript tile refresh |
| Message actions (like/copy/…) | 25735+ | main | Uses `loadProjectPlanningMessages` + `renderChatsPage` redraw |
| `PLANNING_BUSY` / `PLANNING_BUSY_CHATS` | 24817+ | main | Global/per-chat busy; sidebar dots via `syncChatsSidebarBusy` |

## AUD-08 scope → insertion points

| Scope item | Target files / lines | Notes |
|------------|---------------------|-------|
| 1 `chats-conv-client.js` | **new** `app/chats-conv-client.js`; serve in `app/monitor.mjs` static allowlist like `/chat-workspace/*.js` | Loaded from main script after route `SEC==='chats'`; no inline store |
| 2 Incremental render | Export single-message template from `app/lib/chats-hub.mjs` (today only full-page functions); wire in `renderChatsPage` (24426) and hub transcript host | Replace `innerHTML` full list paths; keep actions on same template |
| 3 Streaming view | Pending row in template + client `subscribe` throttle (10/s) | Today busy clock `updatePlanningBusyClock` (24855+) |
| 4 `renderChatMarkdown` | **new** `app/lib/chat-markdown.mjs` + small page bundle | Replace raw `esc()` text paths in message template |
| 5 Send path | **`submitProjectPlanningMessage` (25179)** branch on `chat.serviceV2`; drop `PLANNING_BUSY` on v2 path; keep compose text until conv ack | Sidebar busy/unread via client store, not `PLANNING_BUSY_CHATS` |
| 6 Failures | New error row template in `chats-hub.mjs` | Triggered from client `job.failed` / `job.interrupted` events |
| 7 Drafts | Existing `localStorage` draft keys in planning compose | No history in LS when v2 on |
| 8 Legacy import | First open hook in `renderChatsPage` or thread switch → `POST /api/conv/meta` import (AUD-06) | LS data untouched |
| 9 Voice/hooks | After send/accept: reuse calls from `submitProjectPlanningMessage` success block (~25279+) and voice bridge in embed | Do not edit voice-live |
| 10 Legacy off | Guard all new paths on `chat.serviceV2`; default false | Unchanged legacy when off |

## Overlap with merged audit tasks

| Task | Touches AUD-08 lines | Overlap |
|------|----------------------|---------|
| **AUD-11A** | Workspace panel / session ledger (not chat send path) | Hardening near chats terminal dock; no change to `submitProjectPlanningMessage`; verify ledger does not store terminal text |
| **AUD-04B** | `app/index.html` page-side token wrapper / renewal | Any new `fetch` in client must use same token header pattern as `/api/conv/*` |
| **AUD-21-P1** | CSS/adaptive only; frozen Home/map/sphere | Chats rules largely unchanged; avoid new global CSS that hits frozen shells |
| **W203 FIX-CHATS-MOBILE-GAP** | `index.html:156` shell padding, `#s-chats.page--chats-vsc` ~1767 | Layout only; incremental DOM must keep bottom dock reservation |
| **CHATS-HUB-RECONCILE** (pending) | Moves functions from embed ↔ `chats-hub.mjs` | AUD-08 should implement against reconciled exports, not duplicate inline |

## Suggested commit order (one branch after baseline)

1. **`chat-markdown.mjs`** + fixtures (scope 4) — no UI wire yet.
2. **Export message template** from `chats-hub.mjs`; parity test; regenerate embed (scope 2 partial).
3. **`chats-conv-client.js`** + unit tests for store/SSE (scope 1, 3 helpers).
4. **Monitor static route** for client JS.
5. **`submitProjectPlanningMessage` v2 branch** + feature flag read (scope 5, 10).
6. **`renderChatsPage` incremental path** + paging/scroll helpers (scope 2, 3).
7. **Error row + retry UI** (scope 6).
8. **Import-on-open** hook (scope 8).
9. **Voice/hook parity** pass (scope 9).
10. **Embed regen** + `index-main-script-parse` + chats-hub parity; full `app\` suite.

Tests after each commit that touches runtime: focused new tests first, then full suite in `app\` (ruling 29).

## Dependencies

- **AUD-06** conversation service + legacy import (in baseline via `rc-aud-4` list).
- **AUD-07** streaming adapters + **AUD-07-FIX** (`create-chat`, legacy Claude session read) before enabling `chat.serviceV2`.
- **CHATS-HUB-RECONCILE** slice 0 recommended before large `chats-hub.mjs` edits.

## Risks / stop conditions (from task)

- Claim conflict on `index.html` or `chats-hub.mjs` (active CHATS-HUB-RECONCILE review).
- Any required edit under voice-live / `CHAT-CYCLE-CHILD-*`.

---

Cursor-B