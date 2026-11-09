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

- `npm run mcp:vibes.app` → **62/62 PASS**.
- Сервер табло: **node PID 36124**, порт **7090**, версия **7.3.1**; `loops-monitor-server.log` обновлялся **09.11 ~07:58** (не залежал).
- Логи циклов: **`D:\project\logs`**; журнал сервера: **`D:\project\vabes.app\.tmp\loops-monitor-server.log`**.

## 5. Риск на ночь (один)

**Лимиты Codex (Vabes №17 / №1000 и другие проекты):** при исчерпании квоты или серии `NONE` цикл **остановится**; утром — красная кнопка / перезапуск C, без снятия STOP владельцем.

---

**W161:** в **main** не сливали (по поручению). Планирование на primary без hotfix — см. статус в `.dispatch/status.json` / табло.
