# Замеры и методика — аудит 11.11.2026

Режим аудита: только чтение. Код, настройки, циклы и git-состояние основной папки не менялись. Вспомогательные скрипты и их вывод лежат в `.tmp/audit/` (папка вне git). Секреты не читались: по конфигурациям брались только имена ключей и серверов.

## 1. Окружение

| Что | Значение |
|---|---|
| Табло | v7.3.1, `127.0.0.1:7090`, процесс `node.exe` v22.14.0 из `D:\project\AI-Assistant-Luna\tools\node-v22.14.0-win-x64` |
| Node в PATH | v24.20.0 (`Z:\tools\node\…`, `D:\project\tools\node\…`) |
| Claude Code CLI | 2.1.310, `C:\Users\alex\.local\bin\claude.exe`, модель по умолчанию `claude-sonnet-5-5`, вход по подписке (`apiKeySource: none`) |
| Codex CLI | 0.164.0, `codex.cmd` в папке Node 24; в общем конфиге модель `gpt-6-astra`, `model_reasoning_effort = "xhigh"` |
| Cursor Agent CLI | 2026.11.10-731fb78, `%LOCALAPPDATA%\cursor-agent\agent.cmd`, вход `login` |
| Windows | 11 (сборка 10.0.26200), 23,9 ГБ ОЗУ, схема питания «Сбалансированная» |
| Git | 2.55.0; ветка основной папки на момент замера — `cursor/shell-chrome-unify-1111` (`0c16839`) |

## 2. Запуски CLI (ответ на запрос «ответь одним словом OK»)

Команды запускались из `D:\project\vabes.app`, время — от старта процесса.

| Запуск | Команда | Результат |
|---|---|---|
| Codex, как в коде Vabes | `codex exec --skip-git-repo-check --sandbox workspace-write --approve-for-me --output-last-message <файл>` | Код 2 за 283 мс: `error: the argument '--sandbox <SANDBOX_MODE>' cannot be used with '--approve-for-me'` |
| Codex, исправленные флаги | `codex exec --skip-git-repo-check --approve-for-me --json` (запрос через stdin) | Код 1 за 7,9 с. События: `thread.started` (4,6 с), `turn.started` (5,3 с), `error` и `turn.failed` (7,5 с): «You've hit your usage limit … try again at Nov 17th, 2026 6:15 AM» |
| Codex, облегчённый | `codex exec --skip-git-repo-check --sandbox read-only --ignore-user-config --json` | Код 1 за 4,8 с, тот же отказ по лимиту |
| Claude, поток | `claude -p <запрос> --output-format stream-json --verbose` | Код 0 за 9,3 с. Хук SessionStart на 2,1 с (ответ 10 КБ), `init` на 4,5 с (173 инструмента, 16 плагинов, 28 серверов MCP), ответ на 5,7 с, итог на 8,1 с. Чтение кэша 42 262 токена |
| Claude, облегчённый | то же плюс `--strict-mcp-config --mcp-config {"mcpServers":{}}` | Код 0 за 7,1 с. `init` на 2,5 с (27 инструментов, серверов MCP нет), ответ на 3,6 с |
| Cursor, поток | `agent --trust -p --output-format stream-json --model composer-2.5 <запрос>` | Код 0 за 21,9 с. `init` на 15,9 с, ответ на 19,3 с. Первый холодный запуск за день — 46,7 с |
| Cursor, режим вопросов | то же плюс `--mode ask` | Код 0 за 19,8 с. `init` на 14,0 с, ответ на 17,1 с |

Состав `init` у Claude в папке Vabes: `vabes-local` (подключён), `blender`, коннекторы claude.ai (Claude Docs, Gmail, Google Slides, Sheets, Docs, Calendar, Drive, Canva, Higgsfield), плагины (context7, playwright, design, engineering), а также vercel, stripe, firecrawl, supabase, figma, notion. Большинство — «нужен вход».

В потоке Claude приходит событие `rate_limit_event`: по нему можно показывать состояние лимита в интерфейсе.

### Проверка маршрутов через табло

Один и тот же короткий вопрос отправлен через `/api/owl` (как это делает страница чата), контекст планирования, проект `vabes`:

| Маршрут | Время | Ответ |
|---|---|---|
| `codex` | 3,4 с | `ok: true, source: "local"`, текст «CLI завершился с ошибкой. Проверь подключение и журнал канала.» |
| `claude` | 10,9 с | `source: "claude"`, текст «OK Ничего не читал и не менял, как и просили.» — перевод строки между «OK» и вторым предложением заменён пробелом (находка A-07) |
| `claude`, вопрос с чтением двух файлов (версии в `package.json` и `monitor.mjs`, поле `engines`) | 14,4 с | ответ верный: 7.2.1 и 7.3.1, Node `>=22` |

### Предел размера запроса

Запрос `status` к `/api/owl` с добавочным полем из русских букв: тело 40 КБ → 200; 62 КБ → 200; 68 КБ → 413 `too large`; 120 КБ → 413. Предел в коде — 65 536 байт (`monitor.mjs:1262`). Страница шлёт вместе с сообщением до 12 последних реплик целиком (`planning-context.mjs:9-14`); ответ 413 не является JSON, `r.json()` бросает ошибку, и страница показывает «Нет связи с табло».

## 3. Замеры живой страницы

| Что | Значение | Как мерили |
|---|---|---|
| Замирание сервера | `/favicon.ico` — 3036 и 2943 мс примерно раз в минуту | Серия коротких запросов в течение нескольких минут |
| `/api/status` | 134–216 мс, 141 КБ | Серия запросов подряд |
| Главная страница | 17,7 МБ, сборка на сервере 485 мс, заголовок `cache-control: no-store` | `fetch('/')`, `performance.now()` |
| Перерисовка страницы чатов | 63–119 мс, 9,5 тыс. узлов DOM, 211 сообщений | Несколько вызовов `renderChatsPage(true)` |
| Страница аккаунта | `/account/` и `/api/account/me` → 503 `account-unavailable` | `fetch` |

Состав `app/index.html` по блокам: первый скрипт 16,57 МБ (звук, графика кораблей и пульта и, в последних 1,84 МБ, React и three.js), сборка плана проекта 202 КБ, сборка чатов 143 КБ, основной скрипт 416 КБ (около 4000 строк, 370 функций, 56 присваиваний `innerHTML`, 102 `addEventListener`, 30 вызовов `fetch`), библиотека знаний 28 КБ; стили 294 КБ; разметка 78 КБ.

## 4. Перезапуски табло по дням

По строкам `started v…` в `.tmp/loops-monitor-server.log`:

| Дата | 31.10 | 01.11 | 02.11 | 03.11 | 04.11 | 05.11 | 06.11 | 07.11 | 08.11 | 09.11 | 10.11 | 11.11 (до 13:00) |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Перезапусков | 12 | 11 | 2 | 1 | 2 | 1 | 1 | 1 | 52 | 38 | 0 | 2 |

Там же: 2074 строки `mcp binary missing {"id":"github"}`, 609 эскалаций архитектору (один инцидент — 85 раз), 4 ошибки `listen error` (двойной запуск).

## 5. Диски и папки

| Диск | Размер, ГБ | Свободно, ГБ | Занято |
|---|---|---|---|
| C: | 301,5 | 104,3 | 65,4 % |
| **D:** | **651,3** | **22,0** | **96,6 %** |
| Y: | 368,1 | 67,9 | 81,6 % |
| Z: | 223,6 | 97,7 | 56,3 % |

Крупные папки в `D:\project`: `AI-Assistant-Luna` 207,8 ГБ (4,48 млн файлов), `Red-Hub-Pro` 54,8 ГБ, `webmoon` 32,3 ГБ, `vabes.app` 24,9 ГБ, `PSC-AI` 11,5 ГБ, `Katapp` 5,0 ГБ, `PULSATORIA` 4,7 ГБ, `_inventory` 3,0 ГБ, `tools` 2,8 ГБ, `vibes.app` (мёртвая) 0,72 ГБ.

Внутри `vabes.app`: `.worktrees` 19,9 ГБ (203 889 файлов, 211 рабочих копий; 169 старше пяти дней — 14,9 ГБ), `.tmp` 2,2 ГБ (23 898 файлов, в том числе не меньше восьми архивов сайта по 37–41 МБ), `tools` 0,93 ГБ, `brand` 0,81 ГБ, `.git` 0,56 ГБ.

Данные приложения `%LOCALAPPDATA%\Vabes`: `account` (4 файла), `claude-chat-sessions` (4 привязки), `config`, `cycles`, `secrets` (2 файла, не открывались), `owl.json`, `projects.json`.

## 6. Git основной папки (только чтение)

- 212 рабочих копий, 212 локальных веток, 5 stash-записей (это улики инцидента 02.11, их нельзя трогать).
- Текущая ветка на 95 коммитов впереди `loops-main` и на 12 позади; `main` и `origin/main` стоят на `f8f85d5` от 01.11.
- Резервная ветка `origin/backup/primary-20261111` (`3bd530f`, 11:30) содержит 4523 файла.
- Журнал ссылок за 11.11: 12:00 `checkout` с `cursor/W89-LIVE-LIFECYCLE-r3` на `cursor/knowledge-catalog-1110-phase01`; 12:06 `checkout` на `cursor/library-professions-stub-1111`; 12:11 `reset: moving to HEAD`; 12:11–12:16 четыре коммита; 12:26 `checkout` на `cursor/shell-chrome-unify-1111`. Изменённых и неотслеживаемых записей: утром 2186, после этих операций 675.

## 7. Сессии Claude Code

- Расшифровки лежат в `%USERPROFILE%\.claude\projects\<папка-проекта-через-дефисы>\<идентификатор-сессии>.jsonl`. Для Vabes — `D--project-vabes-app`: 110 файлов, 59 МБ.
- Имя файла равно идентификатору сессии. В строках есть поля `type` (`user`, `assistant`, `system`, `attachment` и служебные), `message.role`, `uuid`, `parentUuid`, `timestamp`, `cwd`, `sessionId`, `isSidechain`.
- Для всех четырёх привязок чатов Vabes к сессиям Claude расшифровки найдены.
- Claude Desktop установлен как пакет Microsoft Store (`Claude_pzs8sxrjxfjjc`); в его конфигурации один сервер MCP — `blender`.

## 8. Тесты

Прогон `node --test` по папке `app` (215 файлов тестов).

| Node | Тестов | Прошло | Упало | Пропущено |
|---|---|---|---|---|
| 22.14.0 (на нём работает табло) | 1153 | 1123 | 29 | 1 |
| 24.20.0 | 1153 | 1133 | 19 | 1 |

Прогон по всему репозиторию из корня (253 файла тестов: `app` 215, `hub` 26, `tools` 6, `site` 2, `site-v2` 2, `launch` 1, `plans` 1) на Node 24.20 после срочной правки: 1537 тестов, 1515 прошло, 21 упало, 1 пропущен. Из упавших 19 — в `app`, как и в прогоне одной папки, и два про сайт: `site-v2/team-export.test.mjs` (запасные MP3 озвучки) и `site/multipage.test.mjs` (архив виджета). Файлы срочной правки эти тесты не затрагивают.

Упавшие на Node 22.14 (на Node 24 проходят тесты модуля аккаунта — примерно 10 из списка):

1. intentional quadrants and a small nursery fit compact desktop and 320px mobile with stable flat geometry
2. seven subagents lazy-load shared artwork, exclude the actual legacy/main choice, and own seven console connectors
3. Better Auth signs up, signs in, persists a server session, and signs out
4. configured mail delivery gates sign-in on verification and exposes recovery mail
5. profile is scoped by account and cannot grant age or operational rights by legacy defaults
6. avatar rejects spoofed types and oversized files
7. account API requires a session and a same-origin mutation; it never confirms an unconfigured license
8. standalone account page and authenticated API work through the Node HTTP adapter
9. patch wires VabesBatchControls into BATCH_UI
10. index.html embedded status feed matches generated runtime file
11. served mascot script order loads board runtime before cyber frame and home
12. cyber home defers quiet mode to dashboard feed detail
13. header has Vabes wordmark and call beside chat settings near workspace control
14. index.html embed includes the generated live-speech-volume runtime verbatim
15. cyber stage static assets are served from mascot folder only
16. builtin Vabes stdio server completes a real MCP handshake
17. monitor account route retains a local account session after runtime recreation
18. shared integration candidate is idempotent, parses and preserves existing message/footer source
19. catalog api returns phase 0+1 cards for authorized request
20. monitor dispatch wires only the dedicated controller and does not mutate cycle controls
21. index embeds project plan launch bundle and project page
22. project planning keeps its own architect chat in the header without a Vabes rail
23. cycle feed skips previous runs and returns new, sanitized stdout while the run is live
24. cycle feed detects truncate and regrow without replaying an unchanged file on touch
25. cycle feed omits oversize partial lines and starts a final tail at a complete line
26. index.html embed includes generated voice-live runtime verbatim
27. quoted fixture diff in old iter log while idle does not trigger provider-limit
28. unstructured limit echo in iter log no longer marks lane limited
29. real launch failures and daily cap remain separate

## 9. Интерфейс

Проверка на ширинах 390, 768, 1024, 1280, 1440 и 1920 px, разделы «Чаты», «Проекты», «Настройки», «Лента».

- Горизонтальной прокрутки страницы и элементов за правым краем нет ни на одной ширине.
- Целей нажатия ниже 28 px: 9–14 в «Чатах», 15–24 в «Проектах» (кнопки с номерами циклов 43–58×26 px, «Важное / Всё» 24 px, поле поиска 26 px).
- Текст мельче 11 px: 11–16 элементов в «Чатах», 21–37 в «Проектах» (подписи ролей циклов 9 px).
- На 390 px: левая панель 250 px по высоте, правое окно 260 px, списку сообщений остаётся около 35 px.
- На 1440 px на одном экране чата 13 размеров шрифта и 9 радиусов скругления; поле ввода смещено (16 px слева, 23 px справа).
- Вкладка настроек «Голос и мозг агента»: панель пустая.

## 10. После срочной правки (11.11, перезапуск в 15:30)

| Проверка | Результат |
|---|---|
| Точечные тесты на Node 24 (маршрут CLI, исполнитель, owl-brain, ансамбль, сессии Claude) | до правки 41 из 41, после — 41 из 41 |
| `node --check app/monitor.mjs` на Node 22.14 и 24.20 | без ошибок |
| Другие серверные модули, изменённые на диске с прошлого старта (12:10) | нет |
| `/api/owl`, тело 66 КБ и 391 КБ | 200 |
| `/api/owl`, тело 586 КБ | 413 в виде JSON: «Сообщение слишком большое: 586 КБ при пределе 512 КБ…» |
| Маршрут `claude` через табло | ответ за 10,5 с |
| Маршрут `codex` через табло | сбой за 7,8 с вместо 3,4 с: вызов доходит до провайдера и получает отказ по лимиту |
| Циклы до и после перезапуска | 22 остановлены, 1 завис, 1 на удержании — без изменений |

Снимок-база: `baseline/primary-20261111-1532`, `bb91064e7fc049f3a7dc2c160baad167c2cacc8b`, 4668 файлов; 1366 файлов отличаются от HEAD; проверка на секреты по 226 файлам, изменённым после утренней резервной ветки, чистая; HEAD, индекс (байты и время) и `git status` основной папки до и после совпали; отдельная рабочая копия от снимка прошла 41 тест и удалена.

## 11. Что не проверялось

- Поведение на чистой машине клиента (установка, первый запуск).
- Виджет рабочего стола, голосовой режим и Telegram в работе: только чтение кода.
- Параллельная работа одной сессии Claude в двух окнах; открытие сессии в Claude Desktop из командной строки; содержимое полей в хуках Codex и Cursor. Эти три пункта вынесены в проверочные шаги промпта AUD-09.
- Содержимое секретов и ключей.
