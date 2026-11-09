# MCP production MVP — заметка владельцу (09.11.2026)

**Ветка:** `cursor/W89-LIVE-LIFECYCLE-r3`  
**Пакет:** `hub/mcp/` (README.ru, manifest, icon, `install-vabes-mcp.ps1`)

## Три настройки

1. **Настройки → Подключения** → режим **«Авто (CLI, затем MCP)»**, канал **Codex** или **Cursor** (Gemini/DeepSeek — только в расширенном режиме).
2. **Локальная лицензия (разработка)** включена + **MCP vibes.app** включён.
3. `mcp.local.json` в `%LOCALAPPDATA%\Vabes\config\` (образец: `hub/mcp/mcp.local.example.json` или `npm`/скрипт `hub/mcp/install-vabes-mcp.ps1`) → **Обновить stdio-сессии**.

## Один поток добавления MCP

PowerShell из корня репозитория:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File hub/mcp/install-vabes-mcp.ps1
```

Затем в табло: лицензия + MCP + «Обновить».

## Планирование / чат

- По умолчанию каналы **Codex / Cursor / Claude**; **MCP vibes.app**, **GitHub**, API — чекбокс **«Расширенные каналы»**.
- Исполнитель: **«Авто (MVP)»** (balanced); economy/max — в расширенных каналах.

## Чеклист без регрессий

- [x] `npm run mcp:vibes.app` — 73/73 (09.11.2026, resume после deadline_exceeded).
- [ ] Короткое сообщение в планировании (Codex/Cursor) — ответ, `source` = CLI.
- [ ] После Refresh — каталог коннекторов показывает running для cursor/codex (если бинарники в PATH).
- [ ] Режим **Авто** не блокирует чат при выключенном MCP.
- [ ] Не выбирать GitHub / MCP vibes.app в планировании, пока сервер не **running**.

Подробнее: `.dispatch/mvp-routing-auto-mode-owner-note.ru.md`, Obsidian `MCP — шпаргалка пользовательский коннектор.ru.md`.
