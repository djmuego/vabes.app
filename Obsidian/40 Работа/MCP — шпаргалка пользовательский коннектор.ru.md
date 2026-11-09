---
doc-id: MCP-CUSTOM-CONNECTOR-CHEATSHEET
searchSummary-en: >-
  Canonical owner cheat sheet for the «custom MCP connector» form in MCP vibes.app (Vabes tablo, not Cursor IDE placeholders): maps Name, STDIO vs HTTP, Command, Args, env, and cwd to real presets in app/lib/mcp.local.example.json (vibes-app builtin marker, subscription CLI wrappers for cursor/codex, github-mcp-server stdio). Cross-links planning-mcp-vs-cli and Obsidian MCP port notes.
---

# MCP — шпаргалка пользовательский коннектор

**Канон:** `.dispatch/mcp-custom-connector-cheatsheet.ru.md` (тот же `doc-id`: **MCP-CUSTOM-CONNECTOR-CHEATSHEET**).  
При расхождении править **сначала** `.dispatch`, затем синхронизировать это зеркало.

## Навигация по базе знаний

| Тема | Заметка |
| --- | --- |
| Отчёт фазы 1, пошаговое подключение | [[MCP-LUNA-PORT — отчёт MCP vibes.app 09.11]] |
| Пакет MVP `hub/mcp/` | `hub/mcp/README.ru.md`; заметка `.dispatch/mcp-mvp-production-owner-note.ru.md` |
| Спека W172 / инвентарь Luna ↔ Vabes | [[MCP-LUNA-PORT-1]] |
| MCP vs CLI в планировании | см. `.dispatch/planning-mcp-vs-cli-owner-note.ru.md` (зеркало в репо, не дублировать длинные таблицы) |
| Образец JSON | `app/lib/mcp.local.example.json` |

## Содержание (кратко)

1. Форма «пользовательский MCP» заполняется **пресетами vibes.app**, не плейсхолдером `openai-dev-mcp`.
2. Только **STDIO**; HTTP — вне канона хоста Vabes на 09.11.2026.
3. Поля формы → `id`, `label`, `command`, `args`, `locality`, `secretNames` в `%LOCALAPPDATA%\Vabes\config\mcp.local.json`.
4. Четыре штатных коннектора: **vibes-app**, **cursor**, **codex**, **github** (`github-mcp-server` в PATH).
5. После правок: **Настройки → Подключения → Обновить stdio-сессии**.

Полные таблицы полей и инструктаж — в **`.dispatch/mcp-custom-connector-cheatsheet.ru.md`**.
