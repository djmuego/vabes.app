# HERDR-CHAT-OPENPANE-1

**Исполнитель:** Cursor  
**Ветка:** `cursor/HERDR-CHAT-OPENPANE-1` @ `2e884fde` (worktree `.worktrees/cursor-herdr-openpane`, база `67cec5f2`)  
**Задача:** HIGH — «Открыть терминал» должно открывать выбранную панель Herdr агента.

## Herdr CLI (read-only)

- `herdr pane list`, `herdr pane get <pane_id>`, `herdr pane read` — чтение; `herdr pane focus --pane <ID>` — фокус в UI Herdr (управление сессией, не raw text).
- Сокет-API адаптера в Vabes сейчас: `agent.list`, `pane.read` (см. `herdr-adapter.mjs`); write-пути отдельно в `herdr-write.mjs`.

## Выбор подхода

**Вариант (b):** read-only просмотр панели через уже существующий `GET /api/herdr/pane` (token + pane ∈ `agent.list`).  
**Не (a):** `pane.focus` на сервере — это управление окном Herdr, новый write/socket action, выше риск; вне scope «без write path».

Поведение: кнопка «Открыть терминал» передаёт `pane` → вкладка **Терминал** → live raw-лента выбранной панели (polling 2s), кнопка «Терминал проекта» возвращает к обычному PTY.

## Изменения

- `app/herdr-agents-ui.js` — `openTerminal(state.pane)`, `syncTerminal`, стили Herdr-pane в терминале.
- `app/index.html` — `openTerminal(pane)`, `chats.herdr.terminal.pane` в `chatsWsStore`, `syncChatsTerminal` переключает режим.
- `app/lib/herdr-agents-ui.test.mjs` — тесты на pane id и wiring.

Сервер / `lanes.json` / primary — **без изменений**.

## Тесты

```
node --test app/lib/herdr-agents-ui.test.mjs app/lib/herdr-agents-view.test.mjs app/lib/herdr-adapter.test.mjs
→ 25/25 pass (в т.ч. 13 в UI+view, +12 adapter)
```

## Блокеры

- Не фокусирует отдельное окно Herdr на рабочем столе — только встроенный raw-view в Chats. Для нативного focus Herdr — отдельная задача (a) с ревью write-guard.
- Primary tree не трогали; накат через `apply-herdr-chat.ps1` после merge/review.