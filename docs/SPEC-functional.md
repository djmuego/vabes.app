> **Актуализация01.11.2026.** Канонический брендVabes/vabes.app; физический путьD:\project\vibes.appсохранён. Текущий план/статусы — `Obsidian/00 Главное/00 Карта исполнения vNext.md`; всё ниже сохраняет исходный технический срез и историю. PDFдобавил зависимостиPDFKit/fontkitи локальные шрифтыNoto Sans; прежнее «без зависимостей» не описывает полный текущий сервер.

# Функциональная спецификация — Control Panel v6.0 (31.10.2026)

Сервер: `node monitor.mjs` → `http://127.0.0.1:7090`, только localhost. Опрос страницей каждые 5 с. Все алгоритмы ниже реализованы в `monitor.mjs` (сервер) и `index.html` (страница).

## 1. Модель данных цикла (lane)
Из `lanes.json`: `n` (номер), `project`, `key` (luna|webmoon|redhub), `lane` (имя), `role`, `vendor` (cursor|codex|claude), `letter` (A/B/C/S/O — для claim-файлов), `dir` (папка цикла), `launcher` (cmd-файл запуска).

В папке цикла: `config.json` (`model`, `strongModel`, `dailyMaxIterations`, `capSince`, `iterationTimeoutMinutes`, `pauseBetweenIterationsSeconds`, `idlePauseMinutes`, `command`), `logs\loop.log` (строки `ISO iteration N start` / `ISO iteration N end exit=K RESULT: <TYPE> <item> <branch/sha> …`, `cap reached`, `idle - sleeping`, `TIMEOUT`, `loop finished`), `logs\<дата>\iteration-*.log`, `loop.pid`, `STOP` (текст; слово `HOLD` — ручная блокировка).

## 2. Разбор журнала
`parseLog`: пары start/end → итерации `{k, t, start, dur, exit, type, item, text, raw, timeout}`. `type` — первое слово после `RESULT:` (RELEASE, REVIEW, IMPLEMENT, FIX, REBASE, PLAN, DECIDE, POSTREVIEW, LANES, MAP, STATUS, BLOCKED, IDLE, NONE). Русские формы: `TYPES` (метка + глагол). `item` — второе слово; `MODEL_STRONG` и `ENV` в BLOCKED дают особые тексты.

Русское название задачи: `status.json → tasks[id]` (с усечением суффиксов `-s1`, `-rb2`); иначе — заголовок блока из `mapDocs` проекта (регулярка по ID в документах карты, кэш).

## 3. Состояние цикла (`laneStatus`)
```
procAlive = pid из loop.pid жив && последняя строка не «loop finished|exiting»
inIteration = есть start без end
state:
  !procAlive            → 'hold' (STOP содержит HOLD) | 'stopped'
  inIteration           → iterMin > timeout+5 ? 'stuck' : 'working'
  последняя «cap reached»   → 'cap'
  последняя «idle - sleeping»→ 'idle'
  иначе                 → 'pause'
  procAlive && !working && лог молчит > 75 мин → 'stuck'
power:
  procAlive ? (STOP ? 'stopping' : 'on') : (HOLD ? 'hold' : STOP ? 'off' : 'down')
```
`off` — выключен намеренно (есть STOP без HOLD), `down` — упал или не запущен (STOP нет). Счётчик дня `capUsed` — итерации с `max(00:00, capSince)`, без NONE.

Тревоги цикла (уровень, текст, действие): завис (red, restart), остановлен (red, start), выключен кнопкой (gray, start), HOLD (gray), буксует ≥ 2 блока подряд (orange, log), круг на «сильной модели» (orange, restart), ≥ 2 итерации без отчёта (red, log), **дубль процесса** (red, dedupe), **круг** (red, restart/log), остановлен защитой (orange, log).

Лампа проекта: red — есть down/stuck; green — все on; gray — все off/hold; amber — иначе.

## 4. Управление
Все действия — `POST /api/control` с заголовком `x-loops-token` (токен впечатан в страницу при отдаче) и локальным `Origin`. Иначе 403. CORS только для GET `/api/status`, `/api/lane`, `/api/history` и только для origin Луны.

| action | что делает |
|---|---|
| `start` | снимает STOP (не HOLD), если процесс не жив — запускает лаунчер скрыто (`cmd /d /s /c ""<launcher>""`, detached, без окна). **Если процесс цикла уже найден в списке процессов — отказ «уже запущен».** |
| `stop` | пишет STOP «stop (табло …)»; цикл завершит текущую итерацию и выйдет. Opus (`letter O`) не выключается при `project=luna` |
| `restart` | не жив → start; идёт итерация и не завис → stop + отложенный start сразу после итерации (проверка каждые 15 с, до 3 ч); завис → убить дерево процессов только этого цикла (PID из loop.pid, командная строка содержит папку цикла и `cursor-loop.ps1`; родительский cmd.exe с `.cmd`) → start |
| `fix` | hold → ничего; stuck → restart; on → ничего; иначе start |
| пачка (`project`/`all`) | применяет к набору; запуски **разнесены на 20 с** каждый (первый сразу) |
| `dedupe` | убивает лишние копии процесса цикла, оставляя PID из loop.pid |
| `cap` | `{lane|project|vendor|all, value, reset?}` → `dailyMaxIterations=value` (1..capMax) в config.json, бэкап `.tmp-config.bak`, при `reset` — `capSince=now` |
| `cap-reset` | только `capSince=now` |
| `answer` | `{project, id, text}` → строка в `OWNER-ANSWERS.md` + `OWNER ANSWER <id>` в файл вопросов проекта |
| `journal` | запись владельца в `logs\_journal\owner-journal.jsonl` |
| `save-report` / `save-archive` | отчёт за день / отчёт за период в `logs\_reports-daily` / `logs\_reports-archive`, открыть |
| `logs-sync` / `logs-export` / `logs-open` / `logs-open-export` | сбор логов всех нейросетей, выгрузка архива за N дней, папки |
| `open-log` / `open-iter` / `open-dir` | открыть файлы цикла |
| `app` | запустить кнопку из `apps` (только из списка; произвольные файлы запрещены) |
| `pult-open` | открыть папку пульта |
| `tg-open` / `tg-test` / `tg-send` | настройка, проверка, отправка отчёта в Telegram |

## 5. Защита от дурака (`guard` в lanes.json)
| Параметр | По умолчанию | Смысл |
|---|---|---|
| `burstIters` / `burstMin` | 6 / 30 | ≥ 6 итераций за 30 мин, из них ≥ 80 % без результата (BLOCKED/NONE/IDLE или короче `shortIterMin`=4 мин) → **круг** |
| `repeatSame` | 4 | 4 подряд одинаковых результата (тип + задача) за < 3 ч → **круг** |
| `autoStop` | true | раз в минуту: кружащий живой цикл без STOP получает `AUTO-STOP (табло): <причина>`; повтор в течение 2 ч → `HOLD AUTO-STOP …` (снять можно только вручную). После срабатывания считаются только новые итерации, чтобы перезапуск владельцем не был тут же остановлен |
| дубли | — | список процессов `powershell … cursor-loop.ps1` раз в 30 с; ≥ 2 на одну папку → тревога + `dedupe`; запуск с табло запрещён |
| `capMax` / `capConfirm` | 200 / 100 | потолок лимита с табло; выше `capConfirm` — подтверждение |
| пачка | 20 с | между запусками пачкой — пауза, чтобы не задушить память |

Срабатывания пишутся в журнал сервера, в `OWNER-ANSWERS.md` проекта (строка `ТАБЛО: …`) и в `☰ Пульт → Защита`.

## 6. Решения владельца
Источник — `<root>\.dispatch\status.json → decisions[]` (пишет архитектор-агент): `{id, kind (MONEY|ACCESS|PROD|DATA|SCOPE|CHECK|GO|CONFLICT|ARCH), what, waitCost, recommendation, evidence, since, options?}`. Готовые ответы: `options` агента, иначе по типу (`OPTS` в странице). Ответ: `- <дата> · ОТВЕТ ВЛАДЕЛЬЦА · <id> · <текст>` в `OWNER-ANSWERS.md`; дубль `OWNER ANSWER <id> (<дата>, с табло): <текст>` в `questionsFile` проекта. Табло помечает решение отвеченным (последняя строка по id не старше `since`), пока агент не уберёт его из `decisions`.

## 7. Архив работ (`GET /api/history?days=N`)
Все итерации всех циклов за N дней (чтение loop.log до 8 МБ на цикл) + записи владельца → события `{t, date, n, key, project, lane, vendor, model, type, item, ru, title, text, dur, exit}`. `model` — из config.json цикла (Cursor без модели — `auto`). Клиент считает итоги, график по дням и таблицу; «Полезное» = все типы, кроме BLOCKED/IDLE/NONE.

Сводка (`archiveText`): заголовок с периодом; по проекту — выпусков, ревью, кода, планов и решений, «Сделано: …» (русские названия выпущенных задач); записи владельца; итого.

## 7a. Токены (`GET /api/tokens?days=N`)
Только честные источники, без оценок:
- **Codex**: журнал итерации `logs\<дата>\iteration-HHMMSS-NNN.log` заканчивается строкой `tokens used` и числом (разделитель тысяч — любой); файл сопоставляется с итерацией по дате, номеру и времени старта (± 20 мин). Кэш по размеру файла.
- **Claude**: JSONL Claude Code в `claudeProjectsDir` (по умолчанию `%USERPROFILE%\.claude\projects`): у строк `type: assistant` берётся `message.usage` (input + cache_creation + cache_read + output) и `message.model`; файл читается инкрементально (смещение + остаток строки), сессия = файл. Сессия относится к циклу, если её `cwd` = `workdir` цикла, модель совпадает с `config.model` (opus/sonnet/haiku) и старт сессии попал в окно итерации [start − 2 мин, end + 1 мин]; одна сессия — одному циклу. Несопоставленные сессии — «Claude Code вне циклов», сгруппированы по cwd.
- **Cursor**: в текстовом режиме токены не отдаёт → `null` («нет данных»); кандидаты на будущее — `%USERPROFILE%\.cursor\ai-tracking`, JSON-режим вывода.
В `/api/status` у цикла — `tokensToday {total, known, iters}` (кэш 2 мин); в `/api/lane` — `tokens` у итераций за 3 дня.

## 8. Telegram руководству
Конфиг `%LOCALAPPDATA%\luna-loops\telegram.json`: `{token, chatId, daily: "21:00", days: 1}` — вне проектов и логов. Табло: никогда не отдаёт токен в API, маскирует его в ошибках, показывает только замаскированный chatId. Отправка — официальный `api.telegram.org/bot<token>/sendMessage` (HTML, ≤ 3900 символов). Авто-отчёт: раз в минуту проверка времени, один раз в день (`telegram-state.json`).

## 9. Статусы и отчёты (вход от агентов)
`status.json` проекта (пишет архитектор-агент раз в 3 ч или после события): `goal, lastConfirmed{text,evidence,at}, pipeline{written,inReview,needsFix,readyNotReleased,released24h,verifiedByOwner}, queue, blocker, nextStep, decisions[], tasks{id: русское название}, waiting{буква: причина простоя}, whatsNew[{at, rc, text, where}]`.

## 10. Логи всех нейросетей
Отдельные скрипты `logs\_tools\sync-logs.ps1` (каждые 15 мин, robocopy зеркало источников: циклы, Claude Code, Codex, Cursor CLI/IDE, Gemini, Antigravity, отчёты, снимки досок; исключая секреты) и `export-logs.ps1` (архив за N дней с маскировкой ключей). Табло показывает `last-sync.json`, `last-export.json`, источники.

## 11. Запуск и обновление
`ТАБЛО ЦИКЛОВ.cmd` → `start-monitor.ps1`: порядок в папке пульта (один раз), ярлык на рабочем столе, остановка старого сервера (по командной строке и порту), запуск нового без окна (Node из комплекта), ожидание `version` в `/api/status`, окно Edge `--app` на весь экран. Страница сама перезагружается, когда меняется `version`/`started`.
