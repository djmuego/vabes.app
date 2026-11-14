# Сводка браузерной работы Vabes (табло) — для упаковки в VZ

Дата фиксации: **2026-11-09** (+07).  
Источник: `app/index.html` (встроенные runtime-блоки), связанные модули в `app/lib/`, `app/owl-chat.js`, инструменты `tools/build-*.mjs`, записи `BOARD.md`, коммиты ветки `cursor/W89-LIVE-LIFECYCLE-r3`.  
Статус: **исходники и офлайн-тесты**; приёмка владельцем в браузере и упаковка в образ/VM **отдельно**.

---

## 1. Назначение документа

Краткий реестр того, что уже сделано **на стороне браузера** (HTML/CSS/inline JS, embed), чтобы при сборке **VZшника** (образ/контейнер/VM с loopback-табло) не потерять:

- порядок пересборки embed;
- критичные исправления (утечка JS на страницу);
- модель чата планирования и хаба «Чаты»;
- зависимости от `npm ci` и `node tools/build-*.mjs`.

---

## 2. Критичное исправление: утечка JS (`STACK_LIB_TEXT`)

| Поле | Значение |
| --- | --- |
| Симптом | На табло виден сырой текст, начинающийся с `const STACK_LIB_TEXT=` (код библиотеки стеков в DOM). |
| Причина | Блок `<!-- VABES_LIBRARY_COMPANION_* -->` вставлен **внутрь** длинного inline-`<script>`; парсер закрывал скрипт на `</script>` компаньона, дальнейший JS шёл как текст страницы. |
| Исправление | Перед маркером компаньона — `</script>`, после `VABES_LIBRARY_COMPANION_END` — новый `<script>` перед `STACK_LIB_TEXT`. |
| Сборщик | `tools/build-library-companion.mjs`: `ensureLibraryCompanionScriptBoundaries`, `assertNoScriptNesting` (`app/lib/script-nesting.mjs`). |
| Тесты | `tools/build-library-companion.test.mjs` (2 кейса). |
| Коммиты | `6ac26a1` (guard), `017948a` (sync `index.html`). |

**Для VZ:** после любого изменения `app/lib/library-companion.mjs` выполнять `node tools/build-library-companion.mjs` и проверять отсутствие вложенных `<script>` в `index.html`.

---

## 3. Планирование и рельса архитекторов

### 3.1 Обрезка списка (сессия 09.11, агент)

В рельсе чатов планирования остаются только:

1. **Мета-архитектор** — тред `architect` (отображение **Вайбис** / Vaybis), портфельный уровень.  
2. **Архитектор проекта** — тред `project-architect`, герой из `modules.json` / алиаса ключа проекта.

Убраны legacy-преседы: потоки с id = hero-id (`05-evi`, `06-sofa` и т.д.), `lane-N`, произвольные «агенты» и заметки в **сохранённых** тредах.

| Компонент | Файлы |
| --- | --- |
| Логика тредов | `app/lib/planning-chat-threads.mjs` (`filterPlanningSavedThreads`, `buildPlanningChatThreads`) |
| Герой проекта | `app/lib/planning-compose-options.mjs` (`resolveProjectPlanningHeroId`, `loadPlanningHeroes`, `projectPlanningArchitectNickname`) |
| UI панели | `app/lib/project-plan-launch.mjs` — **без** селектора `data-planning-hero` / «Супергерой» в compose |
| Embed в табло | `node tools/build-project-plan-launch.mjs` → маркеры `VABES_PROJECT_PLAN_LAUNCH_*` в `app/index.html` |
| Тесты | `planning-chat-threads.test.mjs`, `planning-compose-options.test.mjs`, `project-plan-launch.test.mjs` (в т.ч. `doesNotMatch` на `data-planning-hero`) |
| Коммиты | `b769666`, `5eae57c`, `28ac7b9` |

### 3.2 Маршрут отправки (браузер)

- Форма: `[data-planning-form]` → `submitProjectPlanningMessage` в `app/index.html`.  
- Транспорт: `requestPlanningOwlChat` → `VabesOwlChat.request` (шim) или `fetch('/api/owl')` с `context: 'planning'` | `'meta-architect'`.  
- Настройки в **localStorage**: `project.planning.channel.*`, `executor.*`, `model.*`, `hero.*`, `architectScope.*`.

Спека/заметка: `.dispatch/planning-architect-route-owner-note.ru.md`, `BOARD.md` (W161, CMD-1189).

---

## 4. Глобальный раздел «Чаты» (W171 / W156)

| Что сделано | Детали |
| --- | --- |
| Навигация | Пункт **«Чаты»** после «Проект», секция `#s-chats`, оболочка **VS Code** (`chats-vsc-*`). |
| Модуль | `app/lib/chats-hub.mjs`, `tools/build-chats-hub.mjs` |
| Данные | **Тот же** store, что и «Проект → Планирование**: `loadProjectPlanningMessages` / `saveProjectPlanningMessages`. Отдельного inbox нет. |
| Сова (W175) | `app/owl-chat.js` — шim: `open/toggle` → `setSec('chats')`, общий `request` на `/api/owl`; выдвижной drawer с историей снят. |
| BOARD | `2026-11-09T02:10:00+07:00` DONE W171/W156 global-chats-hub |

**Для VZ:** hub — часть того же `index.html`; отдельного фронтенд-бандла нет.

---

## 5. Персистентность тредов и сообщений (браузер)

| Ключ / API | Назначение |
| --- | --- |
| `project.planning.msgs.<storeKey>.<threadId>` | Тело переписки по треду |
| `project.planning.threads.<projectKey>` | Метаданные тредов (лимит ~40 в meta) |
| `project.planning.thread.active.<projectKey>` | Активный тред |
| `meta-architect` | Портфельный meta-thread (отдельный store key) |
| `migrateLegacyPlanningMessages`, `migrateMetaArchitectMessages` | Миграция старых ключей при загрузке |
| `planningThreadsMetaForStorage` | В персист уходит в основном `project-architect` (без orchestrator в project store) |

**CHAT-MESSAGE-ACTIONS (09.11):** стабильные id сообщений (`cm-*`), like/dislike в planning store (`app/lib/chat-message-store.mjs`), общий chrome `app/lib/chat-message-chrome.mjs`. Ревью: `.dispatch/reviews/CHAT-MESSAGE-ACTIONS-*.md`. Часть срезов шла в embed message-store **перед** W175 shim — см. `be1b0b1` (SCOPED GO).

**Отдельно:** серверный `POST /api/chat` и файлы `.dispatch/chats/*.json` (`app/lib/chat-sessions.mjs`) **в UI табло на 09.11 не подключены** — см. `plans/chat-terminal-slice-for-cursor.en.md`.

---

## 6. Кнопка «+» / добавление агентов

| Элемент | Где |
| --- | --- |
| UI | `data-planning-add-agent`, классы `chats-vsc-agent-add-btn`, `ppl-planning-chat-add` |
| Разметка | `renderPlanningAddAgentButtonHTML`, диалог `planningAddAgentDialog` — в embed `project-plan-launch` / `index.html` |
| Логика сетей | `app/lib/planning-agent-networks.mjs` (мульти-канал, чипы, лимиты сообщений) — **часть worktree/незакоммиченных срезов**; в коммите `28ac7b9` рельса **упрощена** до meta + project-architect (кнопка «+» может оставаться в разметке хаба для следующих срезов) |

Уточнять визуально после Ctrl+F5: наличие строки «+» в списке чатов vs только два закреплённых треда.

---

## 7. Профиль в шапке

| Коммит | `432fb7d` — «Fix dashboard header layout loop and polish header UX» (09.11 ~06:24) |
| --- | --- |
| UI | `#headerProfileBtn`, `#headerProfilePop`, стили `header-profile-*`, `profile-pop-avatar` (инициалы владельца), подпись героя / локальный профиль |
| Соседние правки | Датчики CPU/RAM/D:, исправление петли `ResizeObserver` `--top-h`, ссылка Galaxy → `/galaxy/`, растягивание «Чаты» по токенам workspace |

---

## 8. Библиотека знаний (раздел табло)

| Блок | Содержание |
| --- | --- |
| Страница | `#s-stack-library`, навигация `data-sec="stack-library"` |
| Каталог | `renderStackLibrary`, `STACK_LIB_TEXT`, API `/api/stack-library`, превью ссылок |
| Компаньон **Ори** | `app/lib/library-companion.mjs` → embed между маркерами `VABES_LIBRARY_COMPANION_*`; хост `#stackLibraryCompanion`, CTA «Предложить ссылку» |
| Стили | `.stack-library-companion*`, `.stack-library-list` в `index.html` |

---

## 9. Прочие браузерные изменения 09.11 (контекст упаковки)

Ниже — зафиксировано в `BOARD.md` / смежных коммитах; **не все** обязательны для минимального VZ, но лежат в том же `index.html` или его embed:

- **W161** — селекторы канала/исполнителя/модели в планировании, проброс в `owl-brain` (`planning-architect-cli`, subscription route).
- **META-ARCH-1** — мета-архитектор через ensemble (сервер; UI — те же формы чата).
- **W89** — голос/live/latency embed, drawer lifecycle (много `tools/build-voice-live-runtime.mjs` и т.п.).
- **CHAT-TERMINAL-DEV** — скины каналов `chats-channel-skin.mjs`, доработки `chats-hub` (терминал-док в UI — оболочка; xterm не в этом срезе).

---

## 10. Чеклист пересборки embed перед упаковкой VZ

Выполнять из корня `D:\project\vabes.app` после изменений соответствующих `app/lib/*.mjs`:

```powershell
npm ci
node tools/build-project-plan-launch.mjs
node tools/build-chats-hub.mjs
node tools/build-library-companion.mjs
# при изменении message-store / voice / batch-controls — см. tools/build-*.mjs и BOARD claims
node --test app/lib/planning-chat-threads.test.mjs app/lib/planning-compose-options.test.mjs app/lib/project-plan-launch.test.mjs
node --test tools/build-library-companion.test.mjs
```

Проверка в браузере (loopback, **Ctrl+F5**):

1. Нет сырого JS на дашборде / в ленте событий.  
2. «Чаты» и «Проект → Планирование» показывают одну историю для выбранного проекта.  
3. В рельсе — **Вайбис** + архитектор проекта, без лишних преседов Eva/Sofa/lane.  
4. «Библиотека знаний» — карточка Ори, форма предложения ссылки.

Сервер: тот же бинарь/скрипт монитора, что отдаёт `app/index.html` (порт по конфигу владельца, обычно loopback). **Перезапуск монитора** при упаковке — по политике владельца, не автоматически из этого документа.

---

## 11. Коммиты-опорники (09.11, чат/планирование/embed)

| SHA (короткий) | Суть |
| --- | --- |
| `b769666` | Сиды только meta + project-local hero |
| `5eae57c` | Refresh embed после фильтра героев |
| `28ac7b9` | Обрезка рельсы, никнеймы архитектора, тесты |
| `6ac26a1` | Guard границ script для library companion |
| `017948a` | Sync index после guard |
| `432fb7d` | Шапка, профиль, layout loop |

---

## 12. Что **не** считается завершённым на стороне браузера

- Полная синхронизация UI с **`/api/chat`** (файловая история на диске).  
- Единый message-store для legacy drawer-чата и planning (CHAT-MESSAGE-ACTIONS — частично, см. NO-GO/GO в `.dispatch/reviews/`).  
- Runtime-проверка маршрута Cursor CLI vs платный Gemini (зависит от настроек и monitor).  
- Визуальная приёмка владельцем всех срезов W89/Home/Galaxy.

---

*Документ подготовлен для Александра и упаковщика VZ. Обновлять при новых коммитах в `app/index.html` или claims на `tools/build-*.mjs`.*
