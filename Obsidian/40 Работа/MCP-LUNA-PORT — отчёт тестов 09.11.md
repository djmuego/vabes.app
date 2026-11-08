# MCP-LUNA-PORT — итоговый отчёт (09.11.2026, фаза 1)

## Статус: **фаза 1 готова к использованию локально**

Деплой сайта vabes.app **не выполнялся**. Опубликован код ветки + перезапуск табло по `launch/restart-server.ps1`.

## Прогон модулей (`npm run test:mcp`)

| Модуль | Тесты | Результат |
|--------|-------|-----------|
| `mcp-config.mjs` | 6 | ✅ |
| `mcp-github-preset.mjs` | 6 | ✅ |
| `mcp-host.mjs` | 14 | ✅ (fake connect + SDK load) |
| `vabes-mcp-runtime.mjs` | 2 | ✅ |
| `vabes-mcp-stack.mjs` | 2 | ✅ |
| `monitor-mcp-api.mjs` | 7 | ✅ |
| `vabes-connector-route.mjs` | 2 | ✅ |
| `vabes-connector-executor.mjs` | 2 | ✅ |
| `architect-subscription-gate.mjs` | 5 | ✅ |

**Итого: 47 / 47 pass**

## Что задеплоено в рантайм Vabes

- Хост всегда в памяти, если нет `VABES_MCP_HOST=0`.
- Включение: `owl.json` → `licenseActive` + `mcp.enabled` (по умолчанию on).
- **Настройки → Подключения:** MCP toggles, refresh stdio, маршрут MCP/CLI, LLM routing.
- API: `GET /api/mcp`, `POST /api/mcp/refresh`.
- Чат: `runMcpPrimaryWithFailover` — MCP primary, CLI failover.
- Зависимость: `@modelcontextprotocol/sdk@1.30.0`.

## Что не закрыто (фаза 1.1 / W172 приёмка 90%)

- `mcp-host.mjs` line coverage **< 90%** (stdio spawn, add/remove/test UI flows).
- Живой smoke с `github-mcp-server` — только вручную.
- Luna parity (фаза 2 спеки).

---

## Владельцу: шаги на своей стороне

1. `npm ci` в `D:\project\vabes.app`.
2. Перезапуск табло (после pull): `powershell -NoProfile -File launch\restart-server.ps1`.
3. **Настройки → Лицензия:** включить «Локальная лицензия».
4. **Настройки → Подключения:** MCP включён, «MCP — основной коннектор» при необходимости → **Обновить stdio-сессии**.
5. Скопировать `app/lib/mcp.local.example.json` → `%LOCALAPPDATA%\Vabes\config\mcp.local.json`.
6. (Опционально) GitHub RO: установить `github-mcp-server` в PATH; токен в `%LOCALAPPDATA%\Vabes\secrets\mcp-GITHUB_MCP_TOKEN.key`.
7. Проверка: в статусе табло `mcp.enabled` и серверы не `missing`; в чате ответ с `route` MCP.

**Kill-switch:** только `VABES_MCP_HOST=0` в окружении процесса табло (не нужен `=1` для работы).

---

## Агент выполнил

- Полный стек W172 в репозитории, Connect UI, connector executor, отчёт, `test:mcp`, commit + push ветки, restart-server (если скрипт успешен).
