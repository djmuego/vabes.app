# VIPS — приёмка назначения циклов (21.11.2026)

Контекст: назначение модуля через мастер «VABES · WORKSPACE» (`#projectWizard`), карточки циклов в проекте (`#project:…:cycles`), зоны ответственности (`#projectWizardPaths`), предупреждение `projectCycleScopeWarning` при запуске.

## Где в коде

| Область | Путь |
| --- | --- |
| Мастер, карточки, предупреждение | `.worktrees/codex-cycle-scope-ui-1121/app/index.html` (кандидат `htmlSha256=56a0003c…`) |
| Реестр, Codex/Claude Code, `assignment.paths` | `app/project-registry.mjs` (+ доработки путей в worktree) |
| Изолированный replay (эталон процедуры) | `tools/cycle-scope-ui-replay.mjs` в том же worktree |
| Установленное табло :7090 | `app/index.html` пин `ccd1cb9f…` — **без** `projectWizardPaths` и `projectCycleScopeWarning` |

## Сценарии

| # | Сценарий | Результат | Доказательство |
| --- | --- | --- | --- |
| S1 | Два остановленных цикла **Codex** на **разных модулях** (map/voice); карточки: модуль, агент, провайдер, модель, зона, статус off | **PASS** (изолированный Edge) | `.tmp/vips-assignment-acceptance-1121/receipt.json`, `overlap-warning.png` |
| S2 | Пересечение зон `app/lib` → диалог «Пересекаются заявленные пути…»; отмена без POST `/api/control` | **PASS** | `receipt.json` → `zeroControlOnCancel` |
| S3 | То же на **живом** `http://127.0.0.1:7090` (без POST control, без старта циклов) | **BLOCKED** | GET `/` и `/api/status`: `clientBuild=a159b5963b7d`, флаги `hasScopeWarning=false`, `hasWizardPaths=false`; ~2.87 GiB RAM &lt; 4 GiB |

Живые циклы Vabes на табло не создавались и не перезапускались.

## Один блокер до владельческой приёмки на стенде

Вырезать кандидат **CYCLE-SCOPE-UI-1121** (интеграция `139ff1b8` / HTML `56a0003c`) на установленный :7090 и повторить S1–S2 в чистом профиле при RAM ≥ 4 GiB (machine-slot).