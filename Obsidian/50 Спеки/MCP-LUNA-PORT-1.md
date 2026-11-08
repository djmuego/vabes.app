# MCP-LUNA-PORT-1 (W172)

**Статус:** срез 09.11.2026 — перенос хоста/конфига в `app/lib`, loopback API, fake-тесты. Деплой продакшена не трогали.

## Источник Луны (путь)

- **Канон реестра:** проект **AI Luna** — `D:\project\AI-Assistant-Luna` (ядро: `luna/packages/core/src/mcp-*.ts`, монорепо `luna/`).
- **Уточнение владельца 09.11:** папка проектов на **D:** в каталоге **`projects`** — искать MCP-стек там; на рабочей машине разработки инвентаря **нет** каталога `D:\projects`, фактический корень Луны — **`D:\project\AI-Assistant-Luna`**. При появлении `D:\projects\<имя-Луны>` — тот же относительный путь `luna/packages/core/src/…`.

## Порядок исполнения (канон 09.11.2026)

1. **Фаза 1 — MCP в Vabes:** довести хост, конфиг, preset, `vabes-mcp-stack`, loopback `GET/POST /api/mcp`, feature-flag `VABES_MCP_HOST`, gate `licenseActive`, fake `connect` в тестах; UI Connect — по приоритету после ядра.
2. **Фаза 2 — паритет на Луне:** обновить пакеты Луны (`@luna/core`, при необходимости `@luna/contracts`), чтобы MCP **работал на обеих сторонах** (одинаковые контракты конфига, list/refresh, без поломки I1 и существующих `mcp.*` RPC).
3. **Фаза 3 — тесты:** довести **покрытие среза MCP-LUNA-PORT до ≥90%** (см. приёмку ниже).

Фаза 2 **не начинается** до зафиксированного GO фазы 1 на Vabes. Фаза 3 — после паритета или параллельно добивкой тестов на Vabes, но **приёмка W172 закрывается только при ≥90%** по согласованному набору файлов.

## Приёмка GO (включая 90%)

| Критерий | Условие |
|----------|---------|
| Инвентарь | Таблица модулей Luna ↔ Vabes актуальна |
| Vabes runtime | `mcp-host` / `mcp-config` / loopback / матрица прав (owner ask, секреты не в JSON) |
| Luna | I1 RPC `mcp.list` / `mcp.add` / `mcp.remove` / `mcp.test` не регрессируют; на Vabes owner-gate подключения — **`mcp.vibes.app`** (бренд **MCP vibes.app**) |
| Fake-тесты | Без живого CLI и без реальных spawn в CI |
| **Покрытие тестами** | **≥90%** по срезу W172: `app/lib/mcp-config.mjs`, `mcp-github-preset.mjs`, `mcp-host.mjs`, `vabes-mcp-stack.mjs`, `monitor-mcp-api.mjs` (и их `*.test.mjs`); замер — `node --test` + отчёт покрытия (c8 или встроенный Node coverage); **целевой уровень 90%** |

## Инвентарь Luna (источник)

| Модуль | Путь Luna | Зависимости |
|--------|-----------|-------------|
| Конфиг серверов | `luna/packages/core/src/mcp-config.ts` | `fs`, `mcp.local.json`, caps 8/32 |
| GitHub preset RO | `mcp-github-preset.ts` | `github-mcp-server`, секрет `GITHUB_MCP_TOKEN` |
| MCP-хост | `mcp-host.ts` | config, preset, опц. `@modelcontextprotocol/sdk` stdio |
| Steps tail | `mcp-steps-tail.ts` | логирование шагов (опц. для порта) |
| Контракты RPC | `luna/packages/contracts/src/rpc.ts` | `McpListResult`, `mcp.*` |
| UI | `luna/apps/web/.../mcp-view-model.ts`, `McpServersCard.tsx` | **не переносили** (Vabes — позже) |
| Builtin fs-ro | пакет `mcp-fs-ro` | **не переносили** (маркер `vabes-mcp-builtin-entry` зарезервирован) |

## Перенесено в Vabes (фаза 1, в работе)

- `app/lib/mcp-config.mjs`
- `app/lib/mcp-github-preset.mjs`
- `app/lib/mcp-host.mjs` (connect injectable; stdio SDK — позже)
- `app/lib/vabes-mcp-stack.mjs` — `%LOCALAPPDATA%\Vabes\config\mcp.local.json`, секреты `secrets/mcp-*.key`
- `app/lib/monitor-mcp-api.mjs` — `GET /api/mcp`, `POST /api/mcp/refresh`
- `app/lib/*.test.mjs` — config + host с fake connect

## Развёртывание (локально, без деплоя)

1. `VABES_MCP_HOST=1` при запуске `monitor.mjs`
2. В Настройках включить **локальную лицензию** (`owl.json` → `licenseActive: true`)
3. Положить `mcp.local.json` в `config/` (массив серверов, как в Luna)

## Адаптация Vabes

- MCP **дополняет** CLI; gate мета-архитектора и MCP `enabled()` требуют `licenseActive`
- Loopback: page token + local Origin (как чат)
- Feature-flag: без `VABES_MCP_HOST=1` API отдаёт `503 mcp-disabled`

## Тесты (текущий срез)

**Команда:** `npm run mcp:vibes.app` (алиас `test:mcp`; fake connect, без живого spawn в CI).

**Подробный отчёт:** `Obsidian/40 Работа/MCP-LUNA-PORT — отчёт MCP vibes.app 09.11.md`.

**Покрытие:** `mcp-config`, `mcp-github-preset`, `vabes-mcp-stack`, `monitor-mcp-api` **≥90%** line; **`mcp-host.mjs` ~57–70%** — W172 ещё не закрыт по критерию 90% на весь срез.

## Не сделано / риски

- Нет пакета `@modelcontextprotocol/sdk` → живой stdio refresh без inject connect не поднимется
- Нет UI Connect/MCP на табло (только статус в `/api/status` → `mcp`)
- `mcp.add` / owner-карточки **MCP vibes.app** не полностью в UI Vabes
- Builtin fs-ro и MCP-сервер Vabes для Луны (W125) — отдельные срезы
- Покрытие **ниже 90%** — W172 не READY
