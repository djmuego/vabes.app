# MCP-LUNA-PORT — отчёт MCP vibes.app (09.11.2026, фаза 1)

> Прежнее имя отчёта: «отчёт тестов» / прогон `test:mcp`. Каноническое имя стека в UI и owner-gate: **MCP vibes.app** (домен привязки `vibes.app`).

## Статус: **фаза 1 готова к использованию локально**

Деплой сайта в прод **не выполнялся**. Опубликован код ветки + перезапуск табло по `launch/restart-server.ps1`.

### Состояние живого деплоя (09.11, loopback)

| Параметр | Значение |
|----------|----------|
| Табло | `http://127.0.0.1:7090`, версия **7.3.1** |
| `mcp.feature` / `mcp.runtime` | `true` |
| `mcp.enabled` | `true` после локальной лицензии в **Настройки → Подключения** |
| Пример сервера в config | запись `id: vibes-app`, `label: MCP vibes.app` в `mcp.local.example.json` |
| GitHub stdio | `state: missing`, если нет `github-mcp-server` в PATH |

## Прогон среза (`npm run mcp:vibes.app`)

Алиас: `npm run test:mcp` → тот же прогон.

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
| `architect-subscription-gate.mjs` | 6 | ✅ (`mcpReady` для `MCP_PRIMARY`) |

**Итого: 47 / 47 pass**

### Повтор (сессия 09.11, «продолжай»)

- `npm run test:mcp` — 47/47.
- `node --test app/owl-brain.test.mjs app/lib/owl-reasoning-route.test.mjs` — 17/17 (4 + 13).
- `app/sync-owl-assets.ps1` — эмбед обновлён (источники валидны).

## Именование MCP vibes.app

| Было | Стало |
|------|--------|
| Owner-gate `mcp.test` | `mcp.vibes.app` |
| Промпт «Проверить MCP-сервер…» | «MCP vibes.app: подключить сервер…» |
| SDK client name `vabes-mcp-host` | `vibes.app-mcp-host` |
| UI «MCP-хост» | **MCP vibes.app** (Настройки → Подключения) |
| npm `test:mcp` (единственное имя) | **`mcp:vibes.app`** (+ алиас `test:mcp`) |

В `mcp.local.json` первая строка-пример — сервер **`MCP vibes.app`** (`id: vibes-app`, builtin marker).

## Что задеплоено в рантайм Vabes

- Хост всегда в памяти, если нет `VABES_MCP_HOST=0`.
- Включение: `owl.json` → `licenseActive` + `mcp.enabled` (по умолчанию on).
- **Настройки → Подключения:** блок **MCP vibes.app**, refresh stdio, маршрут MCP/CLI.
- API: `GET /api/mcp`, `POST /api/mcp/refresh`.
- Зависимость: `@modelcontextprotocol/sdk@1.30.0`.

## Подключение с нуля (кратко)

1. `npm ci` в `D:\project\vabes.app`.
2. `launch\restart-server.ps1` — открыть `http://127.0.0.1:7090`.
3. **Настройки → Подключения** → **Локальная лицензия** → **Включить MCP vibes.app** → **Обновить stdio-сессии**.
4. Скопировать `app/lib/mcp.local.example.json` → `%LOCALAPPDATA%\Vabes\config\mcp.local.json`.
5. Статус: `GET http://127.0.0.1:7090/api/status` → блок `mcp`; `enabled: true`, серверы не `missing` (когда бинари на месте).

**Kill-switch:** только `VABES_MCP_HOST=0`.

## Что не закрыто (фаза 1.1)

- `mcp-host.mjs` coverage **< 90%**.
- Живой smoke `github-mcp-server`.
- Luna RPC `mcp.test` → на Vabes эквивалент owner-gate **`mcp.vibes.app`**.
