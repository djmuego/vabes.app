# TELEGRAM-REPORT-PROJECT-FILTER — manual Telegram report must respect the selected projects

Owner of spec: Vabes architect. Implementer: K. Reviewer: C. Date: 2026-11-03. Priority 1 (small, one slice).
Owner order (03.11): Telegram reports must cover **only Luna and Vabes**. WebMoon and Red Hub must not appear in anything sent to Telegram.

## State today (evidence)
- Board setting is already switched by the owner's order, through the normal Settings -> Telegram form: `projectMode: selected`, `projects: [luna, vabes]`, daily send still `enabled: false`, credentials untouched. `/api/status` -> `telegram` shows it.
- `app/telegram-settings.mjs`, function `tick` (daily report) honours the selection: `projects = projectList().filter(p => c.projectMode === 'all' || c.projects.includes(p.key))`.
- **Gap:** `sendReport` (action `tg-send`, the manual "send PDF to Telegram" button, and any script calling it) ignores the selection. It passes `projects: projectList()` (all four) and `project: options.project || 'all'` to the PDF builder. With the setting above the manual PDF would still list WebMoon and Red Hub.

## Target behaviour
1. One helper `selectedProjects(config)` = same filter as in `tick`, used by both `tick` and `sendReport`.
2. `sendReport`: `projects` for the PDF = `selectedProjects(c)`. Events returned by `getEvents` are filtered to the selected keys before the PDF is built (no change in `monitor.mjs`).
3. `options.project` absent or `'all'` -> all selected projects. A key inside the selection -> that project only. A key outside the selection -> error code `invalid-projects` (existing message), nothing sent.
4. `projectMode: all` keeps today's behaviour (all projects).
5. No change to credentials, fingerprint, schedule, retry, `enabled`, token handling, secret masking.

## Slice (one claim, worktree only)
- **TG-FILTER-1.** Edit `app/telegram-settings.mjs` (helper + two call sites, <= 25 changed lines) and extend `app/telegram-settings.test.mjs`:
  - mode `all` -> PDF projects = all four;
  - mode `selected` [luna, vabes] -> PDF projects = [luna, vabes]; events of webmoon/redhub dropped (fixture with one event per project; assert the builder input);
  - `options.project = 'webmoon'` with that selection -> `invalid-projects`, `fetchImpl` never called;
  - `options.project = 'luna'` -> only luna;
  - `tick` unchanged (existing tests stay green).
  Mutation check: removing the filter in `sendReport` must fail a test.
- Takes effect on the next monitor restart -> restart gate rules apply; stop at READY. The Settings form needs no change.

## Acceptance
- `node --test app/telegram-settings.test.mjs` green.
- With the 03.11 setting, a manual report built from the fixture lists only Луна and Vabes.
- Nothing printed or stored that looks like a token; no change to `%LOCALAPPDATA%\luna-loops\telegram*.json` by the slice.

## Out of scope
Home/Galaxy, Settings UI, other notification channels, owner entries in the PDF (`includeOwner`), turning the daily send on (owner does that after verification).
