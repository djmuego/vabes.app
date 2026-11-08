# Маршрут архитектора в чате «Планирование» (для владельца)

## Что вы видите

При выбранном канале **Cursor (подписка, CLI)** ответ идёт через **`app/lib/planning-architect-cli.mjs`** (`agent` / Codex / Claude). Ключ Gemini **не нужен** для этого маршрута. Предупреждение о подмене CLI платным API показывается только если фактически ответил `source: gemini` или `deepseek`, хотя в селекторе выбран CLI.

Цепочка:

1. UI: проект → **Планирование** → форма `data-planning-form` (`renderPlanningPanel` в `app/lib/project-plan-launch.mjs`).
2. Отправка: `submitProjectPlanningMessage` в `app/index.html` → `POST /api/owl` с `context: 'planning'`.
3. Сервер: `app/monitor.mjs` → `owl-brain.mjs` → функция `chat()`.
4. При `context: planning` и канале **cursor / codex / claude** — вызов CLI; **Gemini API не используется**. Gemini API — только если в селекторе явно выбран **Gemini API** (или обычный чат совы вне планирования).

Селектор канала («Cursor (подписка, CLI)») — это **желаемый** маршрут; предупреждение сравнивает его с фактическим `source: gemini` (`evaluatePlanningBillingRoute` в `app/lib/planning-compose-options.mjs`).

## Как получить ответ через Cursor, а не Gemini

| Вариант | Действие |
| --- | --- |
| **Подписка (по умолчанию)** | В селекторе канала оставить **Cursor (подписка, CLI)** — ответ из CLI. Нужен рабочий `agent` в PATH (см. `tools/cursor-loop/config.json`). |
| **Без нейросети в чате** | **«Передай архитектору: …»** — уйдёт на BOARD как `CMD-…`. Дальше отвечает цикл архитектора, не inline-чат. |
| **Явный платный API** | В селекторе канала выбрать **Gemini API** или **DeepSeek API** — предупреждение о подмене CLI не показывается. |

Настройки совы (**Gemini key**) — в первую очередь **озвучка / TTS** и опционально **Gemini API** в селекторе; на маршрут Cursor CLI они не влияют. **telegram-settings** к планированию не привязаны.

## Планирование: история чата и переключение проектов

- Сообщения хранятся **отдельно для каждого проекта и потока**: `localStorage` `project.planning.msgs.<ключ>.<поток>` (поток по умолчанию `architect`). Старый формат `project.planning.<ключ>` мигрируется в поток архитектора при первом открытии.
- Отправка: `submitProjectPlanningMessage` всегда берёт ключ **`PROJECT_FOCUS_KEY`** (бейдж с названием проекта в шапке панели), в API уходит `project: <ключ>`.
- Сырой JSON от Gemini без поля `reply` в ленту не попадает; дубликат того же ответа за 8 с отбрасывается.

## Пульсатория — GO

Решение владельца по **Пульсатории** уже зафиксировано в рабочих материалах (карта модулей, маршрут планирования в `.dispatch` / Obsidian). **Не дублировать** отдельной строкой в `BOARD.md`, если запись уже есть в контексте CMD-1189 / W161 (09.11.2026).

## Где список модулей после Ctrl+F5

- **План проекта:** тот же проект → подраздел **«План»** (карта из `GET /api/plan?project=…`, файл `<папка проекта>\.dispatch\modules.json`).
- **Пульсатория:** готовый текст для чата — `D:\project\PULSATORIA\.dispatch\planning-response-module-list.md`.
- **Vabes:** `.dispatch\modules.json` (9 модулей vNext).

Перезагрузка **Ctrl+F5** подтягивает `index.html` и снова запрашивает `/api/plan`; **пересборка embed** (`tools/build-project-plan-launch.mjs`) нужна только если меняли `app/lib/project-plan-launch.mjs`, не при правке inline-скрипта отправки в `index.html`.
