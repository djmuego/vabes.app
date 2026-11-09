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

## Пакет MVP (`hub/mcp/`)

Карточка неофициального коннектора: `README.ru.md`, `manifest.json`, `assets/icon.svg`, `install-vabes-mcp.ps1`, зеркало `mcp.local.example.json`. Заметка владельцу: `.dispatch/mcp-mvp-production-owner-note.ru.md`.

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

## Симбиоз трёх моделей (роли)

Схема ролей при подключении **Codex**, **Плот (Plot)** и **Cursor (Composer)** через MCP vibes.app — не замена owner-gate, а рабочий порядок, как держать план согласованным и дешёвым по исполнению.

### 1. Codex и Плот (Plot) — сильные генераторы

| Роль | Модель | Задача |
|------|--------|--------|
| План и ответ | **Codex** | Генерация планов, разбор, технические ответы |
| План и ответ | **Плот (Plot)** | Та же зона: независимый план и ответ для сравнения |

Обе модели — **интеллектуальные**: каждая выдаёт свой вариант плана или ответа. Расхождения между ними — нормальный вход для следующего шага.

### 2. Cursor (Composer) — сводка и контроль качества

**Cursor** — самая **дёшевая** модель в связке. Она **не** подменяет сильные модели на этапе черновика, а:

1. Сравнивает ответы **Codex** и **Плот**.
2. Ловит **расхождения**, формулирует замечания и указывает сильным моделям, где ошибка или пробел.
3. Дожидается, пока **обе** сильные модели подтвердят согласие (*«да, план подходит»*).
4. После согласования выдаёт **один финальный план**: полностью отформатированный, связный, грамотный — единая версия для исполнения.

Итог: дорогие модели думают параллельно; дешёвый Cursor — арбитр, редактор и финальный оформитель.

### 3. Плот (Plot-code) — вечернее окно

**Плот-code** (Вадим Дмитриевич) в общий контур подключается **вечером в 11:00** (локальное время владельца). До этого окна расчёт на Codex + Cursor; в 11:00 Плот входит в симбиоз по расписанию.

### Иерархия в рабочей области (кратко)

```text
Мета-архитектор          ← главный, над всеми; своя визуализация в рабочей области
    └── проекты          ← ниже мета-уровня
            └── агенты   ← внутри каждого проекта
```

**Мета-архитектор** — верхний слой: координация, обзор, отдельная визуализация на табло/в зоне работы. **Проекты** — средний слой. **Агенты** — исполнители внутри конкретного проекта. Коннекторы MCP (Cursor, Codex, Плот) обслуживают этот контур через **Чаты → Коннектор / модель**, не смешивая роли без явного шага сводки в Cursor.

## Что задеплоено в рантайм Vabes

- Хост всегда в памяти, если нет `VABES_MCP_HOST=0`.
- Включение: `owl.json` → `licenseActive` + `mcp.enabled` (по умолчанию on).
- **Настройки → Подключения:** блок **MCP vibes.app**, refresh stdio, маршрут MCP/CLI.
- API: `GET /api/mcp`, `POST /api/mcp/refresh`.
- Зависимость: `@modelcontextprotocol/sdk@1.30.0`.

## Инструкция для клиента — подключение MCP (с нуля)

Это настройка **хоста MCP vibes.app в локальном табло Vabes**, не файл `~/.cursor/mcp.json` в IDE Cursor.

### Шаг 1. Репозиторий и зависимости

```powershell
cd D:\project\vabes.app
npm ci
npm run mcp:vibes.app
```

(`npm run test:mcp` — то же самое.)

### Шаг 2. Скопировать конфиг серверов

| | Путь |
|---|------|
| **Образец в репозитории** | `D:\project\vabes.app\app\lib\mcp.local.example.json` |
| **Рабочий файл (у каждого пользователя)** | `%LOCALAPPDATA%\Vabes\config\mcp.local.json` |
| **Пример для Windows** | `C:\Users\<ИМЯ>\AppData\Local\Vabes\config\mcp.local.json` |

Создайте папку `config`, если её нет. Скопируйте **весь** JSON-массив из example или оставьте только нужные коннекторы (см. ниже).

### Шаг 3. Секреты (только если коннектор их требует)

Файлы **только на диске**, не в Git и не в чат:

| Ключ в `secretNames` | Файл |
|----------------------|------|
| `GITHUB_MCP_TOKEN` | `%LOCALAPPDATA%\Vabes\secrets\mcp-GITHUB_MCP_TOKEN.key` |
| `CURSOR_API_KEY` | `%LOCALAPPDATA%\Vabes\secrets\mcp-CURSOR_API_KEY.key` |
| `OPENAI_API_KEY` | `%LOCALAPPDATA%\Vabes\secrets\mcp-OPENAI_API_KEY.key` |

Содержимое файла — одна строка токена/ключа. Ввод через **Настройки** предпочтительнее, если UI для ключа уже есть.

### Шаг 4. Запустить табло

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File D:\project\vabes.app\launch\restart-server.ps1
```

Откройте в браузере: **http://127.0.0.1:7090**

### Шаг 5. Включить в интерфейсе

1. Левое меню → **Настройки** (`http://127.0.0.1:7090/#settings`).
2. Вкладка **Подключения**.
3. Включить **«Локальная лицензия (разработка)»**.
4. Включить **«Включить MCP vibes.app»**.
5. По желанию включить **«MCP — основной коннектор (CLI запасной)»**.
6. **Не включать** «Приватность: без внешних MCP», если нужны Cursor/Codex/GitHub.
7. Нажать кнопку **«Обновить stdio-сессии»**.

В блоке **«Коннекторы MCP vibes.app»** и списке серверов должны появиться статусы (`running`, `missing`, `error`).

### Шаг 6. Выбрать коннектор в чате

1. Меню → **Чаты**.
2. В форме сообщения: поле **«Коннектор / модель»**.
3. Выберите нужный пункт (см. таблицу ниже) и отправьте сообщение.

### Шаг 7. Проверка

- В табло: **Настройки → Подключения** — строка коннектора не `missing` (для CLI — `running`).
- Или: `http://127.0.0.1:7090/api/status` → объект `mcp` → массив `servers`.

**Отключение хоста:** переменная окружения процесса табло `VABES_MCP_HOST=0` (обычно не задавать).

---

### Коннекторы: что править в `mcp.local.json`

Готовые блоки уже в `app/lib/mcp.local.example.json`. Минимум — один объект на коннектор.

| Коннектор | `id` | `command` | `args` | PATH / бинарь | Секрет |
|-----------|------|-----------|--------|---------------|--------|
| **MCP vibes.app** (builtin, в разработке) | `vibes-app` | `node` | `["vabes-mcp-builtin-entry"]` | `node` в PATH | — |
| **Cursor** | `cursor` | `agent` | `["vabes-mcp-subscription-cli","cursor"]` | `agent` **или** `cursor-agent` | опц. `CURSOR_API_KEY` |
| **Codex** | `codex` | `codex` | `["vabes-mcp-subscription-cli","codex"]` | `codex` | опц. `OPENAI_API_KEY` |
| **GitHub (stdio MCP)** | `github` | `github-mcp-server` | `["stdio","--read-only","--toolsets","repos,pull_requests,actions"]` | `github-mcp-server` | `GITHUB_MCP_TOKEN` |

**Cursor и Codex** в Vabes — **коннекторы подписки CLI**: хост проверяет CLI в PATH и ставит `running` без отдельного stdio MCP-сервера Cursor IDE.

**GitHub** — настоящий stdio MCP: без `github-mcp-server` в PATH будет **`missing`**.

**MCP vibes.app (builtin)** — пока может быть **`error`** до появления встроенного stdio-entry; для работы чата используйте **Cursor** или **Codex**.

---

### Типичные статусы после «Обновить stdio-сессии»

| Статус | Что сделать |
|--------|-------------|
| `running` | Коннектор готов для чата |
| `missing` | Установить бинарь в PATH или исправить `command` |
| `error` | Смотреть лог табло; для `vibes-app` — ожидаемо до fs-ro/builtin |

---

### Краткий чеклист только для **Cursor**

1. Скопировать example → `%LOCALAPPDATA%\Vabes\config\mcp.local.json`.
2. Оставить блок с `"id": "cursor"`, `"command": "agent"`.
3. `npm ci` → `launch\restart-server.ps1`.
4. **Настройки → Подключения** → лицензия + MCP vibes.app → **«Обновить stdio-сессии»**.
5. **Чаты** → **Коннектор / модель** → **Cursor (подписка, CLI)**.
6. В PowerShell: `Get-Command agent` — команда должна находиться.

## Что не закрыто (фаза 1.1)

- `mcp-host.mjs` coverage **< 90%**.
- Живой smoke `github-mcp-server`.
- Luna RPC `mcp.test` → на Vabes эквивалент owner-gate **`mcp.vibes.app`**.
