# Vabes MCP read-only verification — final results (2026-11-21)

**Owner of verification:** Hermes (independent MCP client)
**Purpose:** Confirm Katusha Help is readable, WebMoon is refused, project list scoping verified
**Read-only:** Yes — no settings changed, no cycles started, no production writes

---

## 1. Launch scope and environment

| Item | Value |
|---|---|
| **Date / time (SGT / UTC+8)** | 2026-11-21T06:12:00+08:00 |
| **Version build** | 7.3.2 (server version from /api/status) |
| **Client build** | 264af5bcbfee |
| **MCP transport** | StdioClientTransport (node MCP/server.mjs) |
| **Server cwd** | D:/project/vabes.app |
| **Environment** | VABES_MCP_ALLOWED_PROJECTS=pulsatoria (single key, no wildcard) |
| | VABES_MCP_STATUS_PROJECTS=pulsatoria |
| | VABES_MCP_WORKSPACE_PROJECT=pulsatoria |
| | VABES_MCP_KNOWLEDGE_ROOT=D:/project/vabes.app/app/lib/claims |
| **Server stderr (ENV_CHECK)** | ENV_CHECK="pulsatoria" — env correctly read by server |
| **Tools on stand** | 9 (8 read-only + 1 write `vabes_project_note`, not invoked) |

---

## 2. Three results

### 2.1 What was read (ALLOWED)

**Katusha Help (pulsatoria) — `vabes_project_tasks` returned 15 tasks:**

| Key | Title |
|---|---|
| C1B-COACH-HISTORY | В работе у выделенного субагента в c1b-coach-history... |
| C1C-COACH-TRAINING-STATE | Реализован в dbd612c. 456 тестов... |
| C1D-COACH-SKILL-EDITOR | Реализован в 6bd0d6d. Форма навыка... |
| PB4-HISTORY-REVIEW | История. Браузерная проверка удаления... |
| PB5A-DOC-REVIEW | Документы. Конфликты и сохранение черновика... |
| PB0-R0-REHEARSAL | Выпуск. Общая блокировка ручной и автоматической... |
| PB3-SESSION-RECOVERY | Голос. Выпущен в bd53497... |
| PB6A-KNOWLEDGE-CATALOG | Знания. Выпущены в bd53497... |
| C1A-COACH-AVATAR-PACK | Коуч. Раздельный выбор пакета выпущен... |
| K4C-COACH-TRAINING | Коуч. Обучение Гены выпущено... |
| K4C-COACH-EVAL | Коуч. В bd53497 прошли 20 автономных кейсов... |
| PB6B-PROVIDER-SMOKE | Семантический поиск. Ждёт настроенных эмбеддингов... |
| 9C-PROVIDER-SMOKE | Карты. Ждёт согласованных сервисов геокодинга... |
| 9D-PROVIDER-SMOKE | Изображения. Ждёт отдельного ключа... |
| K4C-SITE-SMOKE | Коуч и видео. Ждёт обычного входа владельца... |

**Result: ALLOWED — 15 tasks, zero error.**

### 2.2 Cycle status (ALLOWED)

**`vabes_cycle_status` (pulsatoria, cycle 19) returned:**

```json
{
  "project": "pulsatoria",
  "number": 19,
  "role": "Модуль 9a — Telegram текст",
  "model": "composer-2.5",
  "state": "idle",
  "power": "on",
  "inIteration": false,
  "waiting": "",
  "lastResult": {
    "type": "IDLE",
    "item": "lane-19",
    "text": "задач нет — ждёт"
  }
}
```

**Result: ALLOWED — 19 returned, zero error.**

### 2.3 WebMoon refusal (DENIED)

**`vabes_project_tasks` (webmoon) returned:**

```json
{
  "project": "webmoon",
  "error": "Project is not available in this connector scope"
}
```

**Result: DENIED — "Project is not available in this connector scope", isError:true.**

---

## 3. General project list scoping (separate check)

**`vabes_board_status` (no project filter) returned:**

```json
{
  "connected": true,
  "version": "7.3.2",
  "projects": [
    { "key": "pulsatoria", "name": "katusha.halp" }
  ],
  "lanes": {
    "running": 0, "hold": 0, "stopped": 1, "waiting": 3, "limited": 0, "stalled": 0
  },
  "mcpEnabled": true
}
```

**Note:** The MCP result shows only `pulsatoria` in `projects` because the `summarizeBoardStatus` filters by `projectAllowed()` using `VABES_MCP_ALLOWED_PROJECTS`. The general board API (loopback `/api/status`) returns the full unfiltered project list: `['luna', 'webmoon', 'redhub', 'pulsatoria', 'vabes']`.

**Conclusion: The MCP tools enforce scope independently of the loopback board API. The board list is unfiltered; MCP tools are the permit list.**

---

## 4. Comparison with previous report (points of comparison)

| Item | Previous report | Current verification | Match? |
|---|---|---|---|
| Version build | 7.3.2 | 7.3.2 | YES |
| Board projects (unfiltered) | luna, webmoon, redhub, pulsatoria, vabes | luna, webmoon, redhub, pulsatoria, vabes | YES |
| Katusha Help tasks | 15 ALLOWED | 15 ALLOWED | YES |
| Cycle status (19) | ALLOWED | ALLOWED | YES |
| WebMoon refusal | DENIED | DENIED | YES |
| MCP env binding | pulsatoria | pulsatoria | YES |

**No discrepancy found. The effective grant is `VABES_MCP_ALLOWED_PROJECTS=pulsatoria` (single key, no wildcard), no live config change.**

---

## 5. Evidence and files

- **Server stderr:** `ENV_CHECK="pulsatoria"` — env correctly inherited from client
- **MCP connection:** stdio, 9 tools, `CONNECTION: SUCCESS`
- **Board version:** 7.3.2
- **Katusha Help tasks:** 15 ALLOWED (see §2.1)
- **Cycle 19 status:** ALLOWED (see §2.2)
- **WebMoon:** DENIED (see §2.3)
- **Reports:** [hermes-vabes-webmoon-consolidated.en.md](D:/project/vabes.app/docs/audit-2026-11-11/evidence/hermes-vabes-webmoon-consolidated.en.md)
- **Vabes LIVE ops evidence:** [hermes-live-operations.en.md](D:/project/vabes.app/docs/audit-2026-11-11/evidence/hermes-live-operations.en.md)
