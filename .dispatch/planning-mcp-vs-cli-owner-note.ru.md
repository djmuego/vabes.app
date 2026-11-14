# Планирование: MCP vs подписка CLI (зафиксировано 09.11.2026)

<!-- Superseded for setup and route semantics on 2026-11-09 by .business/Подключения Vabes — MCP, CLI и протоколы.md. Historical diagnosis below; MCP-primary instructions are not the current runtime contract. -->

Связанные файлы: `app/lib/owl-reasoning-route.mjs`, `app/lib/architect-subscription-gate.mjs`, `app/lib/vabes-connector-route.mjs`, `app/lib/planning-compose-options.mjs`, `app/lib/vabes-mcp-connector-id.mjs`, `app/lib/vabes-connector-executor.mjs`, `app/settings-connections-runtime.mjs`, селектор в `app/lib/project-plan-launch.mjs` / `app/index.html`.

См. также короче про маршрут CLI: [planning-architect-route-owner-note.ru.md](./planning-architect-route-owner-note.ru.md).  
См. также заполнение формы пользовательского MCP (поля Имя, STDIO, команда, аргументы, env, cwd): [mcp-custom-connector-cheatsheet.ru.md](./mcp-custom-connector-cheatsheet.ru.md) (`doc-id`: **MCP-CUSTOM-CONNECTOR-CHEATSHEET**; зеркало: `Obsidian/40 Работа/MCP — шпаргалка пользовательский коннектор.ru.md`, образец [`app/lib/mcp.local.example.json`](../app/lib/mcp.local.example.json)).

## Два уровня выбора канала

| Уровень | Где в UI | Куда пишется | Когда используется |
| --- | --- | --- | --- |
| **Чат проекта** | Проект → **Планирование** (или **Чаты** → панель планирования) → селектор канала (`MCP vibes.app`, `GitHub (MCP)`, `Cursor` / `Codex` / `Claude`, API) | `localStorage` ключ `project.planning.channel.<ключ_проекта>` | Каждая отправка в чат: в API уходит `architectProvider` из `loadPlanningChannel(key)` |
| **Глобальный запасной** | **Настройки** → вкладка **Подключения** → блок «Маршрут LLM» → **Канал архитектора** | `%LOCALAPPDATA%\Vabes\owl.json` → `planning.architectChannel` | Если в теле запроса нет `architectProvider` (редко для планирования) |
| **CLI по умолчанию при сбое MCP** | (не в UI напрямую) | Код: `PLANNING_DEFAULT_ARCHITECT_CHANNEL` в `planning-compose-options.mjs` (сейчас **`codex`**) | Когда в селекторе выбран **`mcp-vibes-app`** или **`github`**, а MCP-сервер не готов — ответ идёт через CLI **Codex**, не Cursor |

Селектор в **Настройках → Подключения** **не синхронизируется** с селектором в чате планирования: в чате важнее выпадающий список у поля ввода.

### Точные клики

**Codex в чате планирования (на один проект):**

1. Табло Vabes → выбери проект (например Vabes).
2. **Планирование** (или **Чаты** с панелью планирования).
3. Выпадающий список канала → **Codex (подписка, CLI)**.
4. Отправь короткое сообщение — в ответе смотри `source` (см. ниже).

**Codex глобально в owl.json (уже для твоего профиля):**

1. **Настройки** → **Подключения**.
2. **Канал архитектора** → **Codex** — сохранится в `owl.json`.
3. Либо вручную: `"planning": { "architectChannel": "codex" }` в `%LOCALAPPDATA%\Vabes\owl.json`.

**Маршрут MCP как основной (не только ярлык в селекторе чата):**

1. **Настройки** → **Подключения**.
2. Включить **MCP vibes.app** (нужна **локальная лицензия**).
3. Включить галочку **«MCP — основной коннектор (CLI запасной)»** → в `owl.json`: `mcp.primaryConnector: true` (сейчас у тебя **`false`** — ведёт себя как «сначала CLI»).
4. **Обновить stdio-сессии** (кнопка обновления MCP в том же блоке).
5. В чате планирования выбрать **MCP vibes.app** или **GitHub (MCP)**.
6. Режим **«Подписка CLI»** в том же блоке настроек оставить как есть (отдельного пункта `mcp-connector` в выпадающем «Режим» в UI пока нет; продвинутый вариант — `reasoning.mode: "mcp-connector"` в `owl.json`).

Поля `reasoning.channel` / `reasoning.enabled` в `owl.json` управляют **совой вне планирования** и probe CLI; для чата планирования решает селектор проекта + gate.

## Идентификаторы коннекторов

| В селекторе планирования | ID MCP-сервера (`mcp.local.json`) | Тип |
| --- | --- | --- |
| **MCP vibes.app** | `vibes-app` | встроенный (builtin), маркер `vabes-mcp-builtin-entry` |
| **GitHub (MCP)** | `github` | stdio, бинарь `github-mcp-server`, секрет `GITHUB_MCP_TOKEN` |
| **Cursor / Codex / Claude** | (не MCP-коннекторы планирования) | прямой CLI через `planning-architect-cli.mjs` |

Логика: `vabes-mcp-connector-id.mjs` → `isMcpPlanningConnector`, `resolveMcpServerId`, `mcpConnectorReadyFor` (нужны `state: running` и `toolCount > 0`).

## Почему MCP vibes.app и GitHub показывают error / missing

По снимку **09.11.2026** (см. [overnight-owner-checklist-20261109.ru.md](./overnight-owner-checklist-20261109.ru.md)):

- **`vibes-app`**: в каталоге коннекторов может быть **error** у builtin — это **не всегда блокирует** ответ: gate смотрит на живой снимок stdio после Refresh.
- **`github`**: **missing** — обычно нет процесса `github-mcp-server` в PATH и/или нет токена в секретах; в `mcp.local.json` запись есть, но сервер не поднялся.

**Cursor** и **Codex** в stdio-матрице MCP часто **`running`** с tool `vabes-mcp-subscription-cli` — это обёртка подписки для MCP-хоста, **не то же самое**, что выбор **MCP vibes.app** в чате.

Пока нужный MCP-сервер не **running** с инструментами, при выборе **MCP vibes.app** / **GitHub** срабатывает **запасной CLI** (`architect-subscription-gate` → `resolveCliChannelForPlanningConnector` → по умолчанию **codex**).

## Почему в ответе `source: cursor` (или `codex`), хотя в чате выбран MCP

Это **ожидаемое поведение на текущей ветке**, а не «сломался Gemini»:

1. В `owl-brain.mjs` для планирования вызывается `runMcpPrimaryWithFailover` → при неготовом MCP или с выключенным `mcp.primaryConnector` — **фактический ответ даёт CLI** (`runPlanningArchitectCli`).
2. Поле **`source`** в JSON ответа — **канал CLI**, который реально ответил (`cursor` / `codex` / `claude`), см. `vabes-connector-executor.mjs`.
3. Поле **`architectProvider`** — то, что **вы выбрали в селекторе** (`mcp-vibes-app`, `cursor`, …).
4. Поле **`connectorRoute`** (если есть): `mcp-connector` vs `subscription-cli` — маршрут оркестратора; при failover ответ всё равно может быть с `source: codex` и `architectProvider: mcp-vibes-app`.
5. W172: даже при готовом MCP текущий executor на части сценариев **прокидывает промпт через CLI** и помечает маршрут MCP — поэтому **`source` не равен «MCP»** в подписи чата.

Успешный ответ через **Cursor subscription CLI** при выборе **MCP Vibes** в UI = **failover на CLI**, не отказ MCP «навсегда».

## Как пробовать **Codex subscription CLI** (сейчас)

**Runtime владельца (проверено агентом 09.11):**

- `%LOCALAPPDATA%\Vabes\owl.json`: `planning.architectChannel: "codex"`, `reasoning.channel: "codex"`, `mcp.primaryConnector: false`.
- Probe `POST /api/owl` `op: test`, `targets: ["reasoning","codex"]`: **cursor / codex / claude — CLI найден**.

**Рекомендуемый порядок проверки:**

1. В чате планирования выбрать **Codex (подписка, CLI)** (см. клики выше).
2. Короткий вопрос («ping») — в ответе ожидать **`source: codex`**, без ключа Gemini.
3. Не трогать глобальный дефолт Cursor в коде репозитория: дефолт в `planning-compose-options.mjs` уже **codex** для failback; глобальные настройки других пользователей не менялись.

## Краткая шпаргалка MCP vs CLI

| Цель | Действие |
| --- | --- |
| Ответ **только Codex CLI** | Селектор чата → **Codex**; `primaryConnector` можно оставить выкл. |
| Пытаться **MCP первым** | Включить **основной коннектор MCP**, Refresh, сервер `vibes-app` или `github` в **running**, в чате — **MCP vibes.app** / **GitHub** |
| Понять, что сработало | Смотреть **`source`** (CLI), **`architectProvider`** (выбор), **`connectorRoute`**, предупреждения gate |
| GitHub MCP | Установить `github-mcp-server`, токен, Refresh; иначе — failover на **codex** |
