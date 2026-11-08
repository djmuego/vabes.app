# Отчёт VIBES-PATH-AUDIT — 6 ноября 2026

Снимок: 2026-11-06 10:13:04 +07:00 (Бангкок); UTC: 2026-11-06T03:13:04Z.

В каноническом дереве найдено **198 строк таблицы** в **63 файлах**; суммарная кратность точных совпадений — **218**. Таблица перечисляет каждую уникальную комбинацию «файл + строка + точная строка»; повторения одного маркера в одной строке указаны отдельной кратностью.

## Охват

Выполнен read-only поиск по текстовым исходникам, скриптам, лаунчерам, конфигурациям, документации и Markdown в `D:\project\vabes.app`, включая `package.json`, `BOARD.md`, `.dispatch/runtime-task-index.json`, `.business/**` и `Obsidian/**`. Поиск велся только в текущем корневом дереве; Git history, `.git`, `.worktrees`, `node_modules`, `.tmp`, `dist`, `coverage`, `build`, `vendor`, `target` и `out` исключены. Два прежних аудиторских отчёта исключены, чтобы не копировать их исторические таблицы. Текущий `.dispatch/review-queue.json` проверен отдельно: совпадений нет.

Искались `vibes.app` (без учёта регистра, включая варианты пути со слешами) и отдельные токены `VIC` / `Vibis` только в строках с явным контекстом папки или пути. Текстовые совпадения сами по себе не доказывают, что файл открывается, запускается или влияет на текущий runtime.

## Найденные строки

| Файл от корня | Строка | Точная строка | Вхождений в строке |
|---|---:|---|---:|
| `.business/00 Vabes — продукт с корня.md` | 312 | `Vibis` | 1 |
| `.business/00 Vabes — продукт с корня.md` | 312 | `vibis` | 1 |
| `.business/00 Vabes — продукт с корня.md` | 313 | `vibes.app` | 1 |
| `.business/galaxy/README.md` | 50 | `D:\project\vibes.app` | 1 |
| `.business/galaxy/Галактика — сейчас и дальше 04.11.md` | 63 | `D:\project\vibes.app` | 1 |
| `.business/Вопросы владельцу.md` | 1 | `D:\project\vibes.app` | 1 |
| `.business/Вопросы владельцу.md` | 1 | `VIC` | 1 |
| `.business/Вопросы владельцу.md` | 11 | `vibes.app` | 1 |
| `.business/Вопросы владельцу.md` | 16 | `D:\project\vibes.app` | 1 |
| `.business/Вопросы владельцу.md` | 16 | `vibes.app` | 1 |
| `.business/Вопросы владельцу.md` | 16 | `VIC` | 1 |
| `.business/Вопросы владельцу.md` | 34 | `vibes.app` | 1 |
| `.business/Журнал решений (бизнес).md` | 8 | `Vibis` | 1 |
| `.business/Журнал решений (бизнес).md` | 8 | `vibis` | 1 |
| `.business/Журнал решений (бизнес).md` | 11 | `Vibis` | 1 |
| `.business/Журнал решений (бизнес).md` | 12 | `vibes.app` | 1 |
| `.business/Журнал решений (бизнес).md` | 12 | `vibis` | 1 |
| `.business/Журнал решений (бизнес).md` | 18 | `D:\project\vibes.app` | 1 |
| `.business/Журнал решений (бизнес).md` | 18 | `VIC` | 1 |
| `.business/Журнал решений (бизнес).md` | 26 | `vibis` | 1 |
| `.business/Журнал решений (бизнес).md` | 34 | `D:\project\vibes.app` | 1 |
| `.business/Журнал решений (бизнес).md` | 34 | `Vibis` | 1 |
| `.business/Коммерция — тарифы и бюджет.md` | 1 | `D:\project\vibes.app` | 1 |
| `.business/Методика, сообщество и MCP — продуктовый план.md` | 3 | `D:\project\vibes.app` | 1 |
| `.business/Паспорт проекта.md` | 1 | `D:\project\vibes.app` | 1 |
| `.business/Паспорт проекта.md` | 20 | `D:\project\vibes.app` | 1 |
| `.business/Риски.md` | 1 | `D:\project\vibes.app` | 1 |
| `.business/Риски.md` | 14 | `vibes.app` | 1 |
| `.business/Сроки и вехи.md` | 1 | `D:\project\vibes.app` | 1 |
| `.dispatch/reviews/VIBES-PATH-README-FIX-4e3d115-20261105.md` | 11 | `D:\project\vibes.app` | 1 |
| `.dispatch/runtime-task-index.json` | 324 | `vibes.app` | 4 |
| `.dispatch/runtime-task-index.json` | 324 | `Vibis` | 1 |
| `.dispatch/runtime-task-index.json` | 324 | `VIC` | 1 |
| `app/lib/legacy-path-launch.test.mjs` | 11 | `vibes.app` | 1 |
| `app/lib/legacy-path-launch.test.mjs` | 14 | `vibes.app` | 1 |
| `app/README.md` | 2 | `D:\project\vibes.app` | 1 |
| `app/README.md` | 2 | `vibes.app` | 2 |
| `BOARD.md` | 1044 | `vibes.app` | 1 |
| `BOARD.md` | 1154 | `vibes.app` | 1 |
| `BOARD.md` | 1971 | `vibes.app` | 1 |
| `BOARD.md` | 2229 | `Vibes.app` | 1 |
| `BOARD.md` | 2230 | `vibes.app` | 1 |
| `BOARD.md` | 2316 | `D:\project\vibes.app` | 1 |
| `BOARD.md` | 2814 | `vibes.app` | 1 |
| `BRAND.md` | 22 | `D:\project\vibes.app` | 1 |
| `brand/agents/chibi-team-v01/coding-agent-pilot-prompt.md` | 13 | `vibes.app` | 1 |
| `brand/portfolio-webmoon/PROMPT-WEBMOON.md` | 7 | `D:\project\vibes.app` | 1 |
| `brand/QA.md` | 3 | `D:\project\vibes.app` | 1 |
| `CLAUDE.md` | 8 | `D:\project\vibes.app` | 1 |
| `CLAUDE.md` | 8 | `vibes.app` | 1 |
| `CLAUDE.md` | 8 | `VIC` | 1 |
| `docs/ARCHITECTURE.md` | 1 | `D:\project\vibes.app` | 1 |
| `docs/ROADMAP-product.md` | 1 | `D:\project\vibes.app` | 1 |
| `docs/SPEC-functional.md` | 1 | `D:\project\vibes.app` | 1 |
| `docs/SPEC-interface.md` | 1 | `D:\project\vibes.app` | 1 |
| `Obsidian/00 Главное/00 Карта исполнения vNext.md` | 370 | `D:\project\vibes.app` | 1 |
| `Obsidian/00 Главное/00 Карта функционала v7.1.md` | 42 | `vibes.app` | 1 |
| `Obsidian/00 Главное/Архитектор Vabes — системный промпт.md` | 22 | `D:\project\vibes.app` | 1 |
| `Obsidian/00 Главное/Архитектор Vabes — системный промпт.md` | 50 | `D:\project\vibes.app` | 1 |
| `Obsidian/00 Главное/Карта проекта.md` | 42 | `D:\project\vibes.app` | 1 |
| `Obsidian/00 Главное/Правила ведения документации.md` | 12 | `D:\project\vibes.app` | 1 |
| `Obsidian/10 Продукт/Брендбук Vabes.md` | 9 | `D:\project\vibes.app` | 1 |
| `Obsidian/10 Продукт/Лицензирование и защита.md` | 12 | `D:\project\vibes.app` | 1 |
| `Obsidian/10 Продукт/О проекте.md` | 10 | `D:\project\vibes.app` | 1 |
| `Obsidian/10 Продукт/О проекте.md` | 17 | `D:\project\vibes.app` | 1 |
| `Obsidian/10 Продукт/О проекте.md` | 25 | `D:\project\vibes.app` | 1 |
| `Obsidian/10 Продукт/Продуктовый план.md` | 10 | `D:\project\vibes.app` | 1 |
| `Obsidian/10 Продукт/Цена и рынок.md` | 12 | `D:\project\vibes.app` | 1 |
| `Obsidian/20 Архитектура/Архитектура.md` | 14 | `D:\project\vibes.app` | 1 |
| `Obsidian/30 Интерфейс/Дизайн v7.1 — задание.md` | 60 | `D:\project\vibes.app` | 1 |
| `Obsidian/40 Работа/00 Эстафета.md` | 7 | `D:\project\vibes.app` | 1 |
| `Obsidian/40 Работа/Аудит старых ссылок на путь — 03.11.2026.md` | 11 | `vibes.app` | 1 |
| `Obsidian/40 Работа/Аудит старых ссылок на путь — 03.11.2026.md` | 11 | `VIC` | 1 |
| `Obsidian/40 Работа/Аудит старых ссылок на путь — 03.11.2026.md` | 12 | `vibes.app` | 1 |
| `Obsidian/40 Работа/Аудит старых ссылок на путь — 03.11.2026.md` | 13 | `vibes.app` | 1 |
| `Obsidian/40 Работа/Аудит старых ссылок на путь — 03.11.2026.md` | 14 | `vibes.app` | 1 |
| `Obsidian/40 Работа/Аудит старых ссылок на путь — 03.11.2026.md` | 15 | `vibes.app` | 1 |
| `Obsidian/40 Работа/Аудит старых ссылок на путь — 03.11.2026.md` | 16 | `vibes.app` | 1 |
| `Obsidian/40 Работа/Аудит старых ссылок на путь — 03.11.2026.md` | 17 | `vibes.app` | 1 |
| `Obsidian/40 Работа/Аудит старых ссылок на путь — 03.11.2026.md` | 18 | `vibes.app` | 1 |
| `Obsidian/40 Работа/Аудит старых ссылок на путь — 03.11.2026.md` | 19 | `vibes.app` | 1 |
| `Obsidian/40 Работа/Аудит старых ссылок на путь — 03.11.2026.md` | 20 | `vibes.app` | 1 |
| `Obsidian/40 Работа/Аудит старых ссылок на путь — 03.11.2026.md` | 21 | `vibes.app` | 1 |
| `Obsidian/40 Работа/Аудит старых ссылок на путь — 03.11.2026.md` | 22 | `vibes.app` | 1 |
| `Obsidian/40 Работа/Аудит старых ссылок на путь — 03.11.2026.md` | 23 | `vibes.app` | 1 |
| `Obsidian/40 Работа/Аудит старых ссылок на путь — 03.11.2026.md` | 24 | `vibes.app` | 1 |
| `Obsidian/40 Работа/Аудит старых ссылок на путь — 03.11.2026.md` | 25 | `vibes.app` | 1 |
| `Obsidian/40 Работа/Аудит старых ссылок на путь — 03.11.2026.md` | 26 | `vibes.app` | 1 |
| `Obsidian/40 Работа/Аудит старых ссылок на путь — 03.11.2026.md` | 27 | `vibes.app` | 1 |
| `Obsidian/40 Работа/Аудит старых ссылок на путь — 03.11.2026.md` | 28 | `vibes.app` | 1 |
| `Obsidian/40 Работа/Аудит старых ссылок на путь — 03.11.2026.md` | 29 | `vibes.app` | 1 |
| `Obsidian/40 Работа/Аудит старых ссылок на путь — 03.11.2026.md` | 30 | `vibes.app` | 1 |
| `Obsidian/40 Работа/Аудит старых ссылок на путь — 03.11.2026.md` | 31 | `vibes.app` | 1 |
| `Obsidian/40 Работа/Аудит старых ссылок на путь — 03.11.2026.md` | 32 | `vibes.app` | 1 |
| `Obsidian/40 Работа/Аудит старых ссылок на путь — 03.11.2026.md` | 32 | `VIC` | 1 |
| `Obsidian/40 Работа/Аудит старых ссылок на путь — 03.11.2026.md` | 33 | `vibes.app` | 1 |
| `Obsidian/40 Работа/Аудит старых ссылок на путь — 03.11.2026.md` | 34 | `vibes.app` | 1 |
| `Obsidian/40 Работа/Аудит старых ссылок на путь — 03.11.2026.md` | 35 | `vibes.app` | 1 |
| `Obsidian/40 Работа/Аудит старых ссылок на путь — 03.11.2026.md` | 36 | `vibes.app` | 1 |
| `Obsidian/40 Работа/Аудит старых ссылок на путь — 03.11.2026.md` | 37 | `vibes.app` | 1 |
| `Obsidian/40 Работа/Аудит старых ссылок на путь — 03.11.2026.md` | 38 | `vibes.app` | 1 |
| `Obsidian/40 Работа/Аудит старых ссылок на путь — 03.11.2026.md` | 39 | `vibes.app` | 1 |
| `Obsidian/40 Работа/Аудит старых ссылок на путь — 03.11.2026.md` | 40 | `vibes.app` | 1 |
| `Obsidian/40 Работа/Аудит старых ссылок на путь — 03.11.2026.md` | 41 | `vibes.app` | 1 |
| `Obsidian/40 Работа/Аудит старых ссылок на путь — 03.11.2026.md` | 42 | `vibes.app` | 1 |
| `Obsidian/40 Работа/Аудит старых ссылок на путь — 03.11.2026.md` | 43 | `vibes.app` | 1 |
| `Obsidian/40 Работа/Аудит старых ссылок на путь — 03.11.2026.md` | 44 | `vibes.app` | 1 |
| `Obsidian/40 Работа/Аудит старых ссылок на путь — 03.11.2026.md` | 45 | `vibes.app` | 1 |
| `Obsidian/40 Работа/Аудит старых ссылок на путь — 03.11.2026.md` | 46 | `vibes.app` | 1 |
| `Obsidian/40 Работа/Аудит старых ссылок на путь — 03.11.2026.md` | 47 | `vibes.app` | 1 |
| `Obsidian/40 Работа/Аудит старых ссылок на путь — 03.11.2026.md` | 48 | `vibes.app` | 1 |
| `Obsidian/40 Работа/Аудит старых ссылок на путь — 03.11.2026.md` | 49 | `vibes.app` | 1 |
| `Obsidian/40 Работа/Аудит старых ссылок на путь — 03.11.2026.md` | 50 | `vibes.app` | 1 |
| `Obsidian/40 Работа/Аудит старых ссылок на путь — 03.11.2026.md` | 51 | `vibes.app` | 1 |
| `Obsidian/40 Работа/Аудит старых ссылок на путь — 03.11.2026.md` | 52 | `vibes.app` | 1 |
| `Obsidian/40 Работа/Аудит старых ссылок на путь — 03.11.2026.md` | 53 | `vibes.app` | 1 |
| `Obsidian/40 Работа/Аудит старых ссылок на путь — 03.11.2026.md` | 54 | `vibes.app` | 1 |
| `Obsidian/40 Работа/Аудит старых ссылок на путь — 03.11.2026.md` | 55 | `vibes.app` | 1 |
| `Obsidian/40 Работа/Аудит старых ссылок на путь — 03.11.2026.md` | 56 | `vibes.app` | 1 |
| `Obsidian/40 Работа/Аудит старых ссылок на путь — 03.11.2026.md` | 57 | `vibes.app` | 1 |
| `Obsidian/40 Работа/Аудит старых ссылок на путь — 03.11.2026.md` | 58 | `vibes.app` | 1 |
| `Obsidian/40 Работа/Аудит старых ссылок на путь — 03.11.2026.md` | 59 | `vibes.app` | 1 |
| `Obsidian/40 Работа/Аудит старых ссылок на путь — 03.11.2026.md` | 60 | `vibes.app` | 1 |
| `Obsidian/40 Работа/Аудит старых ссылок на путь — 03.11.2026.md` | 61 | `vibes.app` | 1 |
| `Obsidian/40 Работа/Аудит старых ссылок на путь — 03.11.2026.md` | 62 | `vibes.app` | 1 |
| `Obsidian/40 Работа/Аудит старых ссылок на путь — 03.11.2026.md` | 63 | `vibes.app` | 1 |
| `Obsidian/40 Работа/Аудит старых ссылок на путь — 03.11.2026.md` | 64 | `vibes.app` | 1 |
| `Obsidian/40 Работа/Аудит старых ссылок на путь — 03.11.2026.md` | 65 | `vibes.app` | 1 |
| `Obsidian/40 Работа/Аудит старых ссылок на путь — 03.11.2026.md` | 66 | `vibes.app` | 1 |
| `Obsidian/40 Работа/Аудит старых ссылок на путь — 03.11.2026.md` | 67 | `vibes.app` | 1 |
| `Obsidian/40 Работа/Аудит старых ссылок на путь — 03.11.2026.md` | 68 | `vibes.app` | 1 |
| `Obsidian/40 Работа/Аудит старых ссылок на путь — 03.11.2026.md` | 69 | `vibes.app` | 1 |
| `Obsidian/40 Работа/Аудит старых ссылок на путь — 03.11.2026.md` | 70 | `vibes.app` | 1 |
| `Obsidian/40 Работа/Аудит старых ссылок на путь — 03.11.2026.md` | 71 | `vibes.app` | 1 |
| `Obsidian/40 Работа/Аудит старых ссылок на путь — 03.11.2026.md` | 72 | `vibes.app` | 1 |
| `Obsidian/40 Работа/Аудит старых ссылок на путь — 03.11.2026.md` | 73 | `vibes.app` | 1 |
| `Obsidian/40 Работа/Аудит старых ссылок на путь — 03.11.2026.md` | 74 | `vibes.app` | 1 |
| `Obsidian/40 Работа/Вопросы владельцу.md` | 13 | `vibes.app` | 1 |
| `Obsidian/40 Работа/Журнал решений и изменений.md` | 13 | `D:\project\vibes.app` | 1 |
| `Obsidian/40 Работа/Журнал решений и изменений.md` | 20 | `vibis` | 1 |
| `Obsidian/40 Работа/Журнал решений и изменений.md` | 27 | `D:\project\vibes.app` | 1 |
| `Obsidian/40 Работа/Журнал решений и изменений.md` | 27 | `vibis` | 2 |
| `Obsidian/40 Работа/Журнал решений и изменений.md` | 30 | `vibis` | 1 |
| `Obsidian/40 Работа/Журнал решений и изменений.md` | 36 | `D:\project\vibes.app` | 1 |
| `Obsidian/40 Работа/Журнал решений и изменений.md` | 37 | `Vibis` | 1 |
| `Obsidian/40 Работа/Журнал решений и изменений.md` | 62 | `vibis` | 1 |
| `Obsidian/40 Работа/Журнал решений и изменений.md` | 72 | `Vibis` | 3 |
| `Obsidian/40 Работа/Журнал решений и изменений.md` | 72 | `vibis` | 4 |
| `Obsidian/40 Работа/Журнал решений и изменений.md` | 74 | `D:\project\vibes.app` | 1 |
| `Obsidian/40 Работа/Журнал решений и изменений.md` | 82 | `D:\project\vibes.app` | 1 |
| `Obsidian/40 Работа/Журнал решений и изменений.md` | 83 | `Vibis` | 1 |
| `Obsidian/40 Работа/Журнал решений и изменений.md` | 91 | `D:\project\vibes.app` | 1 |
| `Obsidian/40 Работа/Журнал решений и изменений.md` | 91 | `Vibis` | 1 |
| `Obsidian/40 Работа/Задание v7.2 — Классика, бренд, режимы.md` | 12 | `D:\project\vibes.app` | 1 |
| `Obsidian/40 Работа/Задание v7.2 — Классика, бренд, режимы.md` | 23 | `D:\project\vibes.app` | 1 |
| `Obsidian/40 Работа/Задание v7.2 — Классика, бренд, режимы.md` | 36 | `D:\project\vibes.app` | 1 |
| `Obsidian/40 Работа/Идеи и решения ночи 03.11 — главный архитектор.md` | 167 | `vibes.app` | 1 |
| `Obsidian/40 Работа/К главному архитектору.md` | 13 | `D:\project\vibes.app` | 2 |
| `Obsidian/40 Работа/К главному архитектору.md` | 13 | `Vibis` | 2 |
| `Obsidian/40 Работа/К главному архитектору.md` | 20 | `Vibis` | 2 |
| `Obsidian/40 Работа/К главному архитектору.md` | 20 | `vibis` | 2 |
| `Obsidian/40 Работа/К главному архитектору.md` | 20 | `VIBIS` | 2 |
| `Obsidian/40 Работа/К главному архитектору.md` | 23 | `D:\project\vibes.app` | 1 |
| `Obsidian/40 Работа/К главному архитектору.md` | 23 | `Vibis` | 1 |
| `Obsidian/40 Работа/К главному архитектору.md` | 27 | `D:\project\vibes.app` | 2 |
| `Obsidian/40 Работа/К главному архитектору.md` | 30 | `D:\project\vibes.app` | 1 |
| `Obsidian/40 Работа/К главному архитектору.md` | 31 | `vibes.app` | 1 |
| `Obsidian/40 Работа/Отчёт Codex — дизайн v7.1 31.10.md` | 10 | `D:\project\vibes.app` | 1 |
| `Obsidian/40 Работа/Отчёт Codex — дизайн v7.1 31.10.md` | 47 | `D:\project\vibes.app` | 1 |
| `Obsidian/40 Работа/Отчёты циклов/Review VIBES-PATH-LAUNCH-FIX 2026-11-04.md` | 7 | `D:\project\vibes.app` | 1 |
| `Obsidian/40 Работа/План P1.md` | 12 | `D:\project\vibes.app` | 1 |
| `Obsidian/40 Работа/План P2.md` | 12 | `D:\project\vibes.app` | 1 |
| `Obsidian/40 Работа/Предложение — расширение карты по конкурентам 01.11.md` | 14 | `vibes.app` | 1 |
| `Obsidian/40 Работа/Реестр пожеланий владельца — Vabes.md` | 20 | `D:\project\vibes.app` | 1 |
| `Obsidian/40 Работа/Сводный план — Vabes, сайт, герой и виджет.md` | 12 | `D:\project\vibes.app` | 1 |
| `Obsidian/60 Wiki/Vibis (продукт).md` | 14 | `Vibis` | 2 |
| `Obsidian/60 Wiki/Vibis (продукт).md` | 14 | `vibis` | 1 |
| `Obsidian/90 Источники/Задание vabes.app — дизайн v7.1 31.10.md` | 2 | `vibes.app` | 1 |
| `Obsidian/90 Источники/Задание vabes.app — дизайн v7.1 31.10.md` | 8 | `vibes.app` | 1 |
| `Obsidian/90 Источники/Задание vabes.app — дизайн v7.1 31.10.md` | 10 | `vibes.app` | 1 |
| `Obsidian/90 Источники/Задание vabes.app — дизайн v7.1 31.10.md` | 13 | `D:\project\vibes.app` | 1 |
| `Obsidian/90 Источники/Задание vabes.app — дизайн v7.1 31.10.md` | 13 | `vibes.app` | 1 |
| `Obsidian/90 Источники/Задание vabes.app — дизайн v7.1 31.10.md` | 57 | `D:\project\vibes.app` | 1 |
| `Obsidian/90 Источники/Задание vabes.app — дизайн v7.1 31.10.md` | 59 | `D:\project\vibes.app` | 1 |
| `Obsidian/90 Источники/Реестр источников.md` | 26 | `D:\project\vibes.app` | 1 |
| `Obsidian/log.md` | 7 | `Vibis` | 2 |
| `Obsidian/log.md` | 7 | `vibis` | 1 |
| `Obsidian/log.md` | 12 | `D:\project\vibes.app` | 1 |
| `Obsidian/log.md` | 12 | `Vibis` | 1 |
| `Obsidian/README.md` | 10 | `D:\project\vibes.app` | 1 |
| `plans/galaxy-refactor/01-master.en.md` | 18 | `D:/project/vibes.app` | 1 |
| `plans/galaxy-refactor/07-readiness-and-acceptance.en.md` | 7 | `D:/project/vibes.app` | 1 |
| `plans/galaxy-refactor/11-react-flow-rebuild-handoff.en.md` | 15 | `D:/project/vibes.app` | 1 |
| `plans/galaxy-refactor/20-stage-a-inventory.en.md` | 5 | `D:\project\vibes.app` | 1 |
| `plans/galaxy-refactor/22-chat-a-resume-0411.en.md` | 3 | `vibes.app` | 1 |
| `plans/prompts/ui-layout-preview-for-claude.en.md` | 7 | `D:/project/vibes.app` | 1 |
| `plans/prompts/ui-layout-preview-for-cursor.en.md` | 7 | `D:/project/vibes.app` | 1 |
| `site/.qa/before/assets/owl-art.js` | 2 | `vibes.app` | 3 |

## Статус

Это завершённый read-only аудит. Исходники, лаунчеры и runtime не изменялись; папка `D:\project\vibes.app` не открывалась и не проверялась. Исторические и документальные упоминания оставлены без изменений; дальнейшая правка требует отдельных ограниченных задач и проверки file-claim владельцев.
