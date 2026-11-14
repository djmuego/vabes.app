# Chats: ready reply suggestions, one tap to send (W194) — PARKED

Task ID: CHAT-SUGGESTED-REPLIES-1110. Owner wish, 10 November 2026 (W194 in `Obsidian/40 Работа/Реестр пожеланий владельца — Vabes.md`).

**Status: parked.** Do not start until the owner says the queue is free. The work must also wait until CHATS-OWNER-FIXES-1110 and CHATS-SIDEBAR-BUSY-SENSORS-1110 are accepted. This spec is architecture only and is not in `runtime-task-index.json`, so cycles do not pick it up. Reviewer: Vabes architect. Expected implementer: Codex (owner desktop) or K.

## Goal

After each agent reply, the chat shows 2–4 ready reply chips above the composer, in the spirit of the Codex desktop app. Each chip is a complete, well-formed message written from the conversation context, so the owner does not have to type "GO", "small" and similar words. **One tap sends it to the agent immediately.** A secondary action puts the text into the composer so the owner can edit it before sending.

## Design

1. **Source — the answering agent, at no extra cost.**
   - The architect prompt in `app/lib/planning-architect-cli.mjs` gets one closing rule. After the plain-text answer, the agent adds a final block with 2–4 short messages the owner would most likely send next. Each message is written in the owner's language as a full instruction.
   - The rule is an explicit exception to "plain text, no JSON".
   - This applies to the planning and meta-architect variants and to all channels: Claude, Cursor, Codex.
   - No second model call and no API.
   ```
   <vabes-suggest>
   - Сделай спеку на это и поставь задачу циклу K
   - Да, вариант B — действуй
   - Покажи риски и что проверить вживую
   </vabes-suggest>
   ```
2. **Parsing.** A new module `app/lib/chat-suggestions.mjs` takes only the last block, and only at the very end of the reply.
   - It strips the block from the shown text and from voice playback; the call mode must never read it aloud.
   - Limits: 2–4 items, one line each, 2–240 characters. Markup and control characters are removed, secrets are masked with the existing helper, duplicates are dropped.
   - A missing or broken block means no chips, never an error.
3. **Local fallback at zero tokens, used only when the agent sent no block.**
   - The reply ends with numbered options or A/B options: one chip per option, e.g. "Выбираю вариант 2".
   - The reply asks for a GO: chips "GO — выполняй" and "Нет, сначала покажи план".
   - Otherwise there are no chips.
4. **Storage.** Assistant messages gain an optional `suggestions: [{ text, source: 'agent'|'local' }]` field (`app/lib/chat-sessions.mjs` normaliser, bounded). After a reload, only the latest assistant message shows chips.
5. **Interface** (`app/lib/chats-hub.mjs` near `[data-chats-bottom-dock]`, plus the generated embed in `app/index.html`).
   - One quiet row of chips above the composer, in the current Chats style: no new colours, text-first.
   - **Tap sends at once** through the normal submit path, with the same history, project, thread and channel. The message is marked `via: 'suggestion'` for statistics.
   - The secondary action (small pencil icon, right-click or long-press) inserts the text into the composer without sending.
   - Keyboard: Alt+1…4 sends; Tab focuses the chips row.
   - Chips disappear when the owner starts typing, sends any message, or switches chats.
   - While the chat is busy, chips are disabled. They must use the per-chat busy state from CHATS-SIDEBAR-BUSY-SENSORS-1110.
   - Updating chips must not re-render the whole Chats section, so the terminal focus lock holds.
6. **Settings.** Settings → Chats → "Готовые варианты ответа": on by default, can be turned off. When off, the prompt rule is not added.
7. **Safety.** A chip is untrusted model text. Its only effect is the visible message it sends, exactly as if the owner had typed it. It never triggers MCP actions, GO cards, cycle starts or owner answers directly. Decisions on money, access, production and data still need their own confirmation cards.

## Out of scope

Suggestions in the voice call (spoken options), suggestions from a separate model, analytics dashboards, lane/cycle threads (later).

## Files (claim before editing)

- New: `app/lib/chat-suggestions.mjs` and its test
- `app/lib/planning-architect-cli.mjs` — prompt rule only
- `app/owl-brain.mjs` — pass `suggestions` through the reply
- `app/lib/chat-sessions.mjs`
- `app/lib/chats-hub.mjs` and its test
- `app/index.html` — submit handler and the embed via `tools/build-chats-hub.mjs`

No monitor restart, no provider calls in tests (fake executor), no cycle actions.

## PASS

1. The parser keeps the shown text intact and removes the block. It handles a missing, broken or oversized block and too many or duplicate items. The block is never read aloud.
2. With a fake executor, a reply with a block shows 2–4 chips. One tap sends exactly that text in the same chat; the chips disappear and the busy bar appears.
3. The secondary action inserts the text without sending.
4. Fallback chips appear for numbered or A/B options and for a GO question, and no chips appear otherwise.
5. After a reload, only the latest message shows chips. Turning the feature off in Settings removes both the chips and the prompt rule.
6. Terminal focus survives chip updates for 60 s.
7. Live check with the owner on each channel (Claude, Cursor, Codex): the agent returns sensible chips in at least 4 of 5 replies.
8. Screenshots at 1280×720 and 1920×1080, dark and light.

## Estimate

About 1–1.5 days of work. No extra money: a few dozen output tokens per reply on the subscription.
