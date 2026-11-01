# Weekend autonomy runbook — owner decision 2026-11-01 ~10:30 (Asia/Bangkok)

Owner (verbatim intent): "Tomorrow is my day off. The architect takes the initiative and all questions on himself. Questions he cannot decide — park for later and keep working on other map items, never idle. Today's priority is Vabes; other projects also work, with Codex and Cursor. Spend the limits boldly — they reset soon. Set it up right now."

Valid until: 2026-11-03 09:00 Asia/Bangkok (then the normal policy returns unless the owner extends it).

## Policy changes (canon: CLAUDE.md "Owner resource policy", BOARD)
1. The 10 % automation reserve is suspended until 2026-11-03 09:00. Spend freely.
2. The hard stop stays: when remaining provider quota is below 3 %, stop (lane STOP, reason `owner-quota-3pct`), no reply.
3. Claude Code automation stays paused until 2026-11-02 11:00 as previously decided (owner did not lift it). Codex + Cursor are the workforce.
4. Architect authority (weekend): decide SCOPE/ARCH/CHECK/CONFLICT/GO-to-loops-main inside the canon (map, registry, specs) and merge reviewed GO branches into `loops-main`. Still owner-only: MONEY beyond existing subscriptions, ACCESS (new credentials/permission bypass/`--yolo`), PROD (deploys, main branch, live server restarts), DATA deletion. Those go to «Вопросы владельцу — отложено до 03.11» and the architect moves on.

## Autonomy addendum — append verbatim to tools/codex-loop/lane-c-prompt.md (Vabes architect lane)
```
## Weekend autonomy (owner 01.11, valid until 2026-11-03 09:00)
You are the Vabes architect for the weekend. Take initiative. Decide SCOPE/ARCH/CHECK/CONFLICT inside the canon yourself and record the decision on BOARD as "ARCHITECT DECISION <item>: <decision> (weekend autonomy)". Questions that need MONEY beyond subscriptions, ACCESS, PROD or DATA deletion: append them to Obsidian/40 Работа/Вопросы владельцу — отложено до 03.11.md and immediately continue with the next item. Never stop with an empty queue while the map (Obsidian/00 Главное/00 Карта исполнения vNext.md) or the registry has open P0/P1/P2 items: write the next bounded Cursor spec (plans/*-for-cursor.en.md + BOARD "NEEDS BUILD <ID>"), review READY branches, merge GO branches into loops-main with a tag, refresh .dispatch/status.json. Priority order today: Vabes W91 quiet mode, OWL-3/OWL-4 sounds (owner wants them ready by morning), OWL-1/OWL-2, W94 owl family handoff (plans/owl-family-handoff-for-cursor.en.md; choreography model: opus), owl persona (plans/owl-persona-for-cursor.en.md), W93 models connectors (plans/models-connectors-for-cursor.en.md), remaining wave-1 items, Hermes connector, W92. The former instruction to create STOP on an empty queue is suspended for the weekend. The 10% reserve is suspended; the 3% hard stop stays.
```

## Runtime setup (executor: Codex desktop chat, outside the sandbox, one pass)
1. **Vabes lane C (Codex):** in tools/codex-loop/config.json set `capSince` to now and `dailyMaxIterations` to 60 (backup to .tmp first). Append the addendum above to lane-c-prompt.md. If tools/codex-loop/STOP exists with an empty-queue reason, remove it through the board Start action. Do not change args.
2. **Vabes lane K (Cursor implementer):** create tools/cursor-loop/ by copying the working Luna Cursor runner (D:\project\AI-Assistant-Luna\tools\cursor-loop\cursor-loop.ps1 and its config.json as the pattern). Use the Cursor agent CLI that actually runs on this machine and a model that `cursor-agent` actually lists (Composer if listed; otherwise the default — record which). Prompt file: tools/cursor-loop/lane-k-prompt.md (already in place). workdir D:\project\vabes.app, dailyMaxIterations 60, iterationTimeoutMinutes 40, pauseBetweenIterationsSeconds 60. Register it on the board under the Vabes project (same registry path/API the board uses for other lanes; letter K, role «реализация», vendor cursor) and start it. If the CLI or the model is missing — BLOCKED with the exact message, do not substitute a paid API.
3. **Other projects (Луна, WebMoon, CRM, Red Hub):** for each Codex and Cursor lane — reset the daily cap (capSince = now) and start it if it is stopped with a routine reason (empty queue, cap, manual stop). Do NOT remove HOLD, security/guard AUTO-STOP, owner-quota-3pct, or any Claude lane STOP. Priority if memory/CPU is tight: Vabes lanes first.
4. Do not restart the board server, do not deploy, do not touch main branches.
5. Report on BOARD one line per lane: project · lane · state (started / already running / left stopped + reason) · cap. Then a short summary in the chat.
