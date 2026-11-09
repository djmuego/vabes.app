# MVP: автоматический маршрут (CLI → MCP) — 09.11.2026

**Ветка:** `cursor/W89-LIVE-LIFECYCLE-r3`  
**Код:** `app/lib/owl-reasoning-route.mjs`, `app/lib/vabes-connector-route.mjs`, `app/lib/architect-subscription-gate.mjs`, `app/lib/vabes-connector-executor.mjs`, `app/settings-connections-runtime.mjs`

См. также: [planning-mcp-vs-cli-owner-note.ru.md](./planning-mcp-vs-cli-owner-note.ru.md)

## Рекомендуемый стек для MVP (планирование + чат совы)

| Приоритет | Маршрут | Когда |
| --- | --- | --- |
| **1** | **Подписка CLI** (Cursor / Codex / Claude Code) | Режим **«Авто»** или «Подписка CLI»; канал в **Настройки → Подключения → Канал архитектора** и/или селектор в чате планирования |
| **2** | **MCP-коннектор** (stdio) | Только если stdio **running** и есть инструменты; в режиме **Авто** — усиление, не блокировка |
| **3** | **Gemini API** | Только при явном выборе режима Gemini или канала Gemini API |
| **Асинхронно** | Без нейросети | Фраза **«Передай архитектору: …»** — слово в слово в лейн O |

**Позже (не в этом срезе):** каталог **проверенных dev-стеков** в библиотеке знаний — кнопка «Библиотека знаний» уже на месте; автоподбор стека из каталога ещё не подключён.

## Что не выбирать в UI на MVP

- **GitHub (MCP)** в селекторе планирования — пока `github-mcp-server` не **running** (иначе тихий failover на Codex).
- **MCP vibes.app** в селекторе — пока builtin/stdio для `vibes-app` не **running** с toolCount > 0.
- **Gemini API** для мета-архитектора — только если сознательно нужен платный API и ключ в настройках.

## `reasoning.mode` в owl.json

| Значение | Поведение |
| --- | --- |
| **`auto`** (дефолт для новых настроек) | Сначала **CLI**; MCP подмешивается, когда готов; без «маршрут не настроен» при сбое MCP |
| `subscription` | Как раньше: при галочке «MCP основной» возможен MCP-first (legacy) |
| `mcp-connector` | Продвинутый: MCP-first, CLI запасной (`mcp.primaryConnector`) |
| `gemini` / `local` | Явные обходные пути |

## Три клика для владельца

1. **Настройки → Подключения** → режим **«Авто (CLI, затем MCP)»** → канал **Codex** или **Cursor**.
2. **Настройки → Лицензия** → включить **локальную лицензию (разработка)**.
3. Проект → **Планирование** → в селекторе **Codex** или **Cursor** (не GitHub / MCP vibes.app, пока не running) → короткое сообщение.

В ответе смотри `source` (реальный CLI), `architectProvider` (что выбрали в UI), `connectorRoute`.

## Что делает «Авто»

- `resolveVabesConnectorRoute` всегда ставит **`subscription-cli`**, пока режим `auto`.
- `runMcpPrimaryWithFailover` **не** поднимает MCP раньше CLI, пока не выбран `mcp-connector`.
- Gate пропускает на CLI без паники, если MCP ещё не готов.
- Каталог verified-dev — одна строка-заглушка в подсказке UI; реализация — отдельная задача.
