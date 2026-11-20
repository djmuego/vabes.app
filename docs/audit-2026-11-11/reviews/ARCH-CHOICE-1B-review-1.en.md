# ARCH-CHOICE-1B — review 1 (Lane-S, STRONG)

Head `52f315e52c98ee78d284ec8a4ef0bf6bd52dcc46` (`cursor/ARCH-CHOICE-1B`), base `b1e9cde…` (rc-aud-5 cand). Task file: `..\prompts\ARCH-CHOICE-1.en.md`, part B. Worktree `.worktrees\_review-B`, head checked with `git rev-parse HEAD`.

## Scope table (ruling 18)

| Scope item (part B) | Where | Result |
|---|---|---|
| 1 model select, kept per chat (project, thread, chat id), project fallback, sent as architectProvider+architectModel | `app/index.html:25986-26024` (load/save), `:26544`, `:26598`, `:26847-26849` | **FAIL**: chatId is never passed to load/save; storage is per thread. Model is sent whatever the route and never cleared when the engine changes (B1, B2) |
| 2 label of `auto` from saved order | `planning-compose-options.mjs:79`, `planning-architect-choice.mjs formatAutoRouteLabel` | OK; pinned by test, mutation M2 caught |
| 3 status line from provider health | `planning-architect-choice.mjs formatArchitectProviderStatusLine`, `index.html:26251` | OK as a function (M4 caught); first render has no data (B4) |
| 4 message foot with engine, model, reserve note | `chats-message-template.mjs`, `index.html:26620-26623` | OK as a function (M3 caught); the page wiring has no test |
| 5 context menu «Движок и модель…» for that chat | `index.html:17461, 21925, 26917` | **FAIL**: opens the compose of the active chat, not of the chat of the menu (B3) |
| 6 settings: order rows, model list editor | `settings-connections-runtime.mjs` (+231) | read, not defective; covered by `settings-connections-runtime.test.mjs` |
| 7 generated blocks through generators, parity | `tools/build-chats-hub.mjs`; both parity tests inside the suite | OK, 0 failures |

## Tests (own worktree, head `52f315e`)

Whole app suite inside `app\`, Node 24, machine slot: 1640 tests, 1636 pass, 0 fail, 4 skip. 0 net-new vs control (empty list).
Mutations of `planning-architect-choice.mjs` (focused run, reverted, tree clean): M1 chat pref precedence — caught; M2 auto label order reversed — caught; M3 foot drops the model — caught; M4 status line ignores the limit — caught.
Not testable by mutation: everything in `index.html` that is not in a lib file — no test touches it (B5).

## Blockers

1. **B1 — "per chat" is per thread.** `loadPlanningChannel`, `savePlanningChannel`, `loadPlanningArchitectModel`, `savePlanningArchitectModel` take `chatId`, but no caller passes it: the select handler (`:26847`, `:26849`) saves with the thread id only, the submit path (`:26544`, `:26598`) reads with the thread id only (the chat id `chatIdentity.chatId` is in the same function). Two chats of one thread share one engine/model, so acceptance 2 («другой чат отвечает Codex, первый всё ещё Claude») fails whenever the chats are in one thread. Also the save writes only the thread key and never the project key, so "a chat without value of its own shows the project's value" is only the legacy value. Fix: carry the chat id of the active chat through the handler, the compose context (`planningArchitectModelSelected`, `channelSelected`) and the submit; a vm test of two chats of one thread.
2. **B2 — a stale model breaks the turn.** The model is stored apart from the engine. Choose Claude + `opus`, then switch the select to Codex: the stored `opus` stays, the new select shows «По умолчанию» (value not in the options), and `:26598` sends `architectProvider: codex, architectModel: opus`; part A rejects a model outside the list of that provider, so the turn fails with a message and no CLI starts. With route `auto` no model select is drawn (`architectRouteUsesCliModel('auto')` is false) yet `:26598` still sends the stored model. Fix: the channel change handler clears (or revalidates against `providerProfiles`) the stored model; the submit sends a model only when the route is a CLI route and the id stands in that engine's list; tests for both.
3. **B3 — the context-menu item does not act on «that chat».** `act==='engine'` (`:26917`) uses `key` and `tid` of the menu only to find the compose form of the project and clicks its overflow trigger: that is the compose of the *active* chat. Choosing the item on another chat edits the wrong chat (with B1 fixed, a different chat id). Fix: make the menu's chat active (as `new`/`history` do) before opening the popover, or open the popover bound to the menu's thread/chat; a test that clicks the item on a non-active chat.
4. **B4 — the first render has no provider data.** `renderChatsPage` starts `refreshPlanningArchitectOwlMeta()` without waiting and nothing re-renders when it returns (`:26246-26249`); until some later event re-renders, the status line is hidden and the model select shows «По умолчанию» only (no lists). A failed status call retries on every render. Fix: re-render the compose once after a successful fetch (and not loop on failure); a test with a fake status.
5. **B5 — the wiring is unpinned.** The task asked for tests of per-chat storage with fallback, the message foot and the context-menu item. The new tests cover only the pure lib functions; nothing runs `index.html` (storage key choice, `change` handler, submit payload, foot after a reply, menu item). Fix: add a vm test of the page functions (the repo has index-vm tests to copy) covering B1–B4 and the foot after a reply carrying `answeredBy`/`model`/`warning`.

## Notes (not blockers)

- `formatClockShort` prints local clock time; the owner's example shows the time of the CLI's own zone. Fine on one machine.
- This head works against a server without part A (lists empty); with part A at its NO-GO head the reply carries no `answeredBy` yet, so the foot falls back to `via`. A GO of part A is needed before an owner check.
- For the owner after apply: acceptance 1–4 of the task file, plus the engine switch Claude/opus → Codex in the same chat.

VERDICT: NO-GO — B1–B5 above.
