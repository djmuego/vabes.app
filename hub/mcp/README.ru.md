# MCP vibes.app — неофициальная карточка (MVP)

Пакет для повторного подключения проверенных stdio-коннекторов Vabes: **Cursor**, **Codex**, **vibes-app builtin**, **GitHub MCP (read-only)**.

## Быстро

1. Скопируйте `mcp.local.example.json` → `%LOCALAPPDATA%\Vabes\config\mcp.local.json` (или возьмите образец из `app/lib/mcp.local.example.json` в репозитории).
2. В табло: **Настройки → Подключения** → **«Авто (CLI, затем MCP)»**, канал **Codex** или **Cursor**, включите **локальную лицензию** и **MCP vibes.app**.
3. **Обновить stdio-сессии** — в списке должны быть running-строки с toolCount &gt; 0 для нужных id.

Одной командой (PowerShell из корня репозитория):

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File hub/mcp/install-vabes-mcp.ps1
```

## Cursor IDE (дополнительно)

Подписка CLI обычно идёт через хост Vabes, не через отдельный MCP в Cursor. Если нужен справочный фрагмент для `.cursor/mcp.json`, смотрите комментарии в `mcp.local.example.json` и `.dispatch/mcp-custom-connector-cheatsheet.ru.md`.

## Marketplace

Поле `marketplace` в `manifest.json` — заглушка для будущей публикации; сейчас установка только через табло + config.

## Документация

| Файл | Назначение |
| --- | --- |
| `Obsidian/40 Работа/MCP — шпаргалка пользовательский коннектор.ru.md` | Форма коннектора |
| `Obsidian/40 Работа/MCP-LUNA-PORT — отчёт MCP vibes.app 09.11.md` | Отчёт и прогон тестов |
| `.dispatch/mvp-routing-auto-mode-owner-note.ru.md` | Автомаршрут CLI → MCP |

## Тесты

```bash
npm run mcp:vibes.app
```
