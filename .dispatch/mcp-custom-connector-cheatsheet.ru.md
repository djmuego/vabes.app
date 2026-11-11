---
doc-id: MCP-CUSTOM-CONNECTOR-CHEATSHEET
searchSummary-en: >-
  Canonical owner cheat sheet for the «custom MCP connector» form in MCP vibes.app (Vabes tablo, not Cursor IDE placeholders): maps Name, STDIO vs HTTP, Command, Args, env, and cwd to real presets in app/lib/mcp.local.example.json (vibes-app builtin marker, subscription CLI wrappers for cursor/codex, github-mcp-server stdio). Cross-links planning-mcp-vs-cli and Obsidian MCP port notes.
---

# MCP — шпаргалка: форма «пользовательский коннектор» (09.11.2026)

<!-- Superseded for current setup by .business/Подключения Vabes — MCP, CLI и протоколы.md. The builtin marker and MCP-primary route below are historical implementation notes, not client setup instructions. -->

**Канонический id документа:** `MCP-CUSTOM-CONNECTOR-CHEATSHEET`  
**Зеркало в базе знаний:** [[MCP — шпаргалка пользовательский коннектор]] (`Obsidian/40 Работа/…`)  
**См. также:** [planning-mcp-vs-cli-owner-note.ru.md](./planning-mcp-vs-cli-owner-note.ru.md), образец [`app/lib/mcp.local.example.json`](../app/lib/mcp.local.example.json)

## О чём эта форма (инструктаж)

1. **Два разных места не путать.** Скрин «Подключиться к **пользовательскому** MCP» (имя *Vabes*, тип **STDIO**, плейсхолдер вроде `openai-dev-mcp`) — это **не** учебный sqlite-пример из интернета. Для стека **MCP vibes.app** в табло Vabes источник истины — файл **`%LOCALAPPDATA%\Vabes\config\mcp.local.json`**, скопированный из репозитория [`app/lib/mcp.local.example.json`](../app/lib/mcp.local.example.json). Форма в UI (когда появится полностью) и ручное редактирование JSON должны давать **один и тот же** набор полей, что в example.
2. **Тип соединения.** Хост Vabes (`app/lib/mcp-host.mjs`) поднимает только **STDIO** (spawn + `@modelcontextprotocol/sdk`). **HTTP/SSE** в этой шпаргалке **не заполняем** — для vibes.app пока нет канонического HTTP-пресета.
3. **Имя в форме ≠ произвольная строка.** В конфиге нужны пары **`id`** (латиница, без пробелов, для API) и **`label`** (что видит человек в «Коннекторы MCP vibes.app»). Плейсхолдер `openai-dev-mcp` — **чужой** пример; для Vabes используйте id из каталога: `vibes-app`, `cursor`, `codex`, `github`.
4. **Секреты не в форму env целиком.** Имена секретов перечисляются в `secretNames`; значения — только в **Настройки → Подключения** или файлах `%LOCALAPPDATA%\Vabes\secrets\mcp-<ИМЯ>.key`. В дочерний процесс попадает урезанный env (allowlist в `mcp-config.mjs`) плюс маппинг токенов для GitHub/Cursor/Codex (`mcp-connector-env.mjs`).
5. **После любого изменения:** **Настройки → Подключения** → локальная лицензия + **«Включить MCP vibes.app»** → **«Обновить stdio-сессии»**. Статусы сверяйте с [planning-mcp-vs-cli-owner-note.ru.md](./planning-mcp-vs-cli-owner-note.ru.md).

## Паттерн для следующих документов (minimal integration)

| Правило | Как здесь |
| --- | --- |
| Один канонический **doc-id** | `MCP-CUSTOM-CONNECTOR-CHEATSHEET` |
| Короткая выдача в `.dispatch/` | этот файл |
| Зеркало в Obsidian + wikilinks | `Obsidian/40 Работа/MCP — шпаргалка пользовательский коннектор.ru.md` → спеки |
| Ссылки из соседних owner-note | строка «См. также» в `planning-mcp-vs-cli-owner-note.ru.md` |
| Код / пути | один example-json, без дублирования таблиц в десяти местах |

## Соответствие полей формы ↔ `mcp.local.json`

| Поле формы (RU) | Поле JSON | Примечание |
| --- | --- | --- |
| **Имя** (отображаемое) | `label` | Напр. `MCP vibes.app` |
| Внутренний ключ (если есть в UI) | `id` | Напр. `vibes-app` — используется в API и планировании |
| **Тип: STDIO / HTTP** | (не в JSON) | В Vabes всегда **STDIO**; `locality`: `builtin` или `external` |
| **Команда** | `command` | Исполняемый файл в PATH или полный путь |
| **Аргументы** | `args` | Массив строк; в форме — по одному аргументу на строку или через запятую |
| **Переменные окружения** | `secretNames` + файлы секретов | Не вставлять токены в Git; для GitHub хост подставит `GITHUB_PERSONAL_ACCESS_TOKEN` из `GITHUB_MCP_TOKEN` |
| **Рабочая папка (cwd)** | *нет в схеме* | Оставить пустым. Пресеты рассчитаны на PATH; для отладки — полный путь в `command` |

Готовый массив серверов: до **8** записей (`MCP_SERVER_CAP`).

---

## Пресеты стека Vabes / MCP vibes.app (реальные значения)

Источник: `app/lib/mcp-connector-catalog.mjs`, `app/lib/mcp.local.example.json`.

### 1. MCP vibes.app (по умолчанию, builtin)

| Поле | Значение |
| --- | --- |
| `id` | `vibes-app` |
| `label` / Имя | `MCP vibes.app` |
| Тип | **STDIO** |
| `locality` | `builtin` |
| Команда | `node` |
| Аргументы | `vabes-mcp-builtin-entry` |
| env / секреты | — |
| cwd | не задавать |

**Ожидание:** маркер зарезервирован под встроенный fs-ro; статус может быть **`error`** до порта builtin — для рабочего чата часто берут **cursor** или **codex** (см. отчёт [[MCP-LUNA-PORT — отчёт MCP vibes.app 09.11]]).

### 2. Cursor (subscription CLI через MCP-хост)

| Поле | Значение |
| --- | --- |
| `id` | `cursor` |
| Имя | `Cursor (subscription CLI)` |
| Тип | **STDIO** (обёртка, не отдельный MCP-бинарь Cursor IDE) |
| `locality` | `external` |
| Команда | `agent` (альтернатива: `cursor-agent` — полное имя в PATH) |
| Аргументы | `vabes-mcp-subscription-cli`, `cursor` |
| Секрет (опц.) | `CURSOR_API_KEY` |
| cwd | не задавать |

Проверка: `Get-Command agent` в PowerShell.

### 3. Codex (subscription CLI)

| Поле | Значение |
| --- | --- |
| `id` | `codex` |
| Имя | `Codex (subscription CLI)` |
| Тип | **STDIO** |
| `locality` | `external` |
| Команда | `codex` |
| Аргументы | `vabes-mcp-subscription-cli`, `codex` |
| Секрет (опц.) | `OPENAI_API_KEY` |
| cwd | не задавать |

### 4. GitHub (настоящий stdio MCP)

| Поле | Значение |
| --- | --- |
| `id` | `github` |
| Имя | `GitHub (read-only)` |
| Тип | **STDIO** |
| `locality` | `external` |
| Команда | `github-mcp-server` |
| Аргументы | `stdio`, `--read-only`, `--toolsets`, `repos,pull_requests,actions` |
| Секрет | **`GITHUB_MCP_TOKEN`** (обязателен для работы) |
| cwd | не задавать |

Без установленного [**github-mcp-server**](https://github.com/github/github-mcp-server) в PATH статус будет **`missing`**.

---

## Неправильный пример (учебники Cursor / OpenAI)

| Что вводят по ошибке | Почему не для Vabes |
| --- | --- |
| Имя `Vabes`, команда `npx`, аргумент `openai-dev-mcp` | Чужой демо-сервер, не каталог `MCP_CONNECTOR_CATALOG` |
| HTTP URL к sqlite / dev MCP | Хост vibes.app не использует этот путь |
| Случайный `cwd` на чужой репозиторий | Схема `mcp.local.json` cwd не хранит; ломает повторяемость |

---

## Быстрый путь владельца (рекомендуется)

```powershell
# Создать config при отсутствии
$cfg = Join-Path $env:LOCALAPPDATA 'Vabes\config'
New-Item -ItemType Directory -Force -Path $cfg | Out-Null
Copy-Item 'D:\project\vabes.app\app\lib\mcp.local.example.json' (Join-Path $cfg 'mcp.local.json')
```

Дальше — **Настройки → Подключения** в табло (см. [[MCP-LUNA-PORT — отчёт MCP vibes.app 09.11]], раздел «Шаг 5»).

---

## Связанные материалы

- [planning-mcp-vs-cli-owner-note.ru.md](./planning-mcp-vs-cli-owner-note.ru.md) — селектор чата vs MCP primary vs failover на CLI  
- [[MCP-LUNA-PORT-1]] — спека порта Luna → Vabes  
- `app/lib/mcp.local.example.json` — единственный машиночитаемый образец в репозитории
