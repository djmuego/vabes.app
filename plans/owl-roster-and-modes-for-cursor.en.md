# W101 — Owl roster = IT department, and team behaviour modes (owner 01.11) — P1

## Team modes (main screen and every section)
| Mode | When | Behaviour |
|---|---|---|
| **Аврал / Focus** | auto when ≥3 lanes busy or a release/candidate is being built; or manual toggle | no idle scenes, no babble; every owl in its work animation (typing, reading scrolls, testing), fast real signals only; reactions limited to GO/NO-GO/test result gestures |
| **Работа / Normal** | default | W99 scenes allowed between real work, normal gaps |
| **Перерыв / Relax** | all lanes idle or waiting on owner | more idle scenes, playful, still quiet |
| **Ночь / Quiet** | W91 schedule or manual | sleep poses, no sound, signals slow and dim |
Mode chip in the header next to Quiet mode; auto-switch can be turned off in Settings → Совы.

## Roster: each owl = one specialty = one real agent role (binding per W95)
Core 6 (build now; covers the daily dev loop):
| # | Owl | Specialty | Bound to |
|---|---|---|---|
| 1 | Sofa (white, main) | Architect / tech lead: plans, specs, decisions | architect lane (C/O) |
| 2 | Cybra | Developer: implementation | Cursor K / Codex implement |
| 3 | Perla | Code reviewer | review verdicts |
| 4 | new | QA / tester | test & smoke runs, gates |
| 5 | new | DevOps / release: CI, builds, deploy, monitoring | release candidates, deploy scripts, guard |
| 6 | new | Designer UI/UX: layouts, visuals, visual QA | design tasks, screenshots |
Extended 4 (hire later, as roles appear in loops):
| 7 | Security: secrets, dependencies, permissions audit | security reviews |
| 8 | Analyst / product: requirements, research, metrics | research/spec lanes |
| 9 | Tech writer: docs, Obsidian wiki, changelog | doc lanes, LINT |
| 10 | Support / on-call: logs, incidents, tickets | log watcher, alerts |
Optional packs: Data/ML, SEO/content (content factory idea).
Rule: an owl appears only when its role is bound to a real lane; unbound owls wait "in the nest" (Settings → Совы → Команда), no fake work.

## Honest scope
The owls visualise agents; agents do the work. Owner-only decisions (money, access, production, data deletion), legal and final product judgement stay human.

## Routing
Art for new owls: owner draws. Role/event table: strong model. Engine (modes, roster registry, binding): Cursor K together with W94/W95/W97.
