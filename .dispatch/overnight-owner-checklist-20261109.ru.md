# Можно ложиться — быстрая проверка (09.11.2026, ~08:00 +07)

См. также: [planning-architect-route-owner-note.ru.md](./planning-architect-route-owner-note.ru.md)

## 1. IBIS / чат планирования (2 мин)

| Вопрос | Ответ |
| --- | --- |
| Что такое **IBIS**? | Отдельной папки/проекта `IBIS` под `D:\project` **нет**. В `BOARD.md`, `.dispatch`, реестре проектов и Luna-очереди строк **IBIS** не найдено. Исторический бренд **Vibis/VIBIS** — не текущий канон (сейчас **Vabes**). |
| Где живёт «чат архитектора»? | **Vabes** → проект → **Планирование** → `POST /api/owl` с `op: chat`, `context: planning`, канал **cursor/codex/claude** (см. owner-note). |
| Дымовой тест (выполнен агентом) | `context: planning`, `architectProvider: cursor` → **`source: cursor`**, ответ ~1 с (без Gemini). |

**PULSATORIA** — отдельный продукт: свой чат **`POST /api/chat`** (Bun/Hono), не табло Vabes.

## 2. Главный архитектор / маршрут подписки

- **`%LOCALAPPDATA%\Vabes\owl.json`**: `licenseActive: true`, `planning.architectChannel: codex`, `mcp.enabled: true`, Gemini для рассуждений **не настроен** (озвучка ElevenLabs — да).
- **MCP refresh** (живой сервер): **cursor** и **codex** — `state: running`, по 1 tool; **vibes-app** — `error` (builtin, **не блокирует** CLI); **github** — `missing` (**не блокирует** ночь).
- **«Передай архитектору: …»** → запись **CMD-…** в `OWNER-ANSWERS.md` / очередь; ответ архитектора асинхронно через **BOARD** и циклы, не inline в чате (см. owner-note).

## 3. Циклы Vabes (обязательные PID)

| Лейн | Файл PID | PID | Процесс |
| --- | --- | --- | --- |
| **K** (cursor-loop) | `tools\cursor-loop\loop.pid` | **19912** | powershell (жив с 05:36) |
| **C** (codex-loop) | `tools\codex-loop\loop.pid` | **52416** | powershell (жив с 07:04) |

На табло: **№16 K** и **№17 C** — `working`, лог **&lt;3 мин**. Дубликатов `loop.pid` для K/C нет (есть отдельный `claude-sonnet-loop` **34608** — не трогать).

**Пульсатория (одной строкой):** 4/4 цикла **on**; D1/PM6b/PMV0 на **дневном cap**, PM9a **idle** (MODULE_DONE); 9b — только с GO владельца.

## 4. MCP + CLI + монитор

**Troubleshooting 09.11 ~08:45 (ночной hotfix):** маршрут **Codex CLI** в `planning-architect-cli.mjs` ломался из‑за снятого флага `--full-auto`, spawn npm-shim `codex` без `.cmd` (ENOENT) и промпта через shell. Исправлено: `codex exec` + stdin, резолв `codex.cmd`, MCP **cursor/codex** subscription — `running` после Refresh; **github** `missing` и **vibes-app** `error` (builtin ещё не портирован) **не блокируют** CLI. После правки — **перезапуск табло** (`launch\start-monitor.ps1`); в чате планирования выбирай **Codex (подписка, CLI)**, не MCP vibes.app.

- `npm run mcp:vibes.app` → **62/62 PASS**.
- Сервер табло: **node PID 36124**, порт **7090**, версия **7.3.1**; `loops-monitor-server.log` обновлялся **09.11 ~07:58** (не залежал).
- Логи циклов: **`D:\project\logs`**; журнал сервера: **`D:\project\vabes.app\.tmp\loops-monitor-server.log`**.

## 5. Риск на ночь (один)

**Лимиты Codex (Vabes №17 / №1000 и другие проекты):** при исчерпании квоты или серии `NONE` цикл **остановится**; утром — красная кнопка / перезапуск C, без снятия STOP владельцем.

## 6. Запуск агентом (~11:34 +07, 09.11)

- **SEO (№10)** и **Sonnet WebMoon/Vabes (№9, №18, №1001):** файл **STOP** — дождутся конца итерации.
- **Лимиты:** PULSATORIA **120/сутки**, Vabes **80**, WebMoon CRM **60**, **capSince** сброшен в `config.json`.
- **Роли** (в `OWNER-ANSWERS.md` трёх проектов, `CMD-OVERNIGHT-0911`): **Codex** — доки/план; **Cursor K / Composer** — код.
- **Работают:** PULSATORIA 14/19 (процесс есть; 15/20 могут ещё ~30 мин показывать cap до пробуждения), Vabes K **pid 19912**, Codex **pid 52416**, WebMoon **6+8**, B **24508** (idle до ~13:49 если нет задач).
- **Табло:** №16/17 могут быть `down` при живом PID (дубликаты 1000–1002) — смотри `loop.pid` и хвост `loop.log`.

---

**W161:** в **main** не сливали (по поручению). Планирование на primary без hotfix — см. статус в `.dispatch/status.json` / табло.
