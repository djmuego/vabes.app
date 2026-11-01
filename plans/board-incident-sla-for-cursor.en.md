# BOARD-INCIDENT-SLA — errors and routine decisions must not hang (direct owner request 2026-11-01)

Owner requirement, in his words: an error that sits for 240 minutes is unacceptable; the architect must look at it after 5 minutes at most and never after more than 70; if a critical error is waiting for a human, skip it so the cycle does not stall; "this moment must be debugged properly". This is infrastructure for all four projects (Luna, WebMoon, Red Hub, Vabes). Vabes is the first consumer.

## Evidence (2026-11-01, machine clock +07)
- C1000 was stopped by the guard at 11:51 and K1002 at 12:06. Both stayed down until the one-time manual recovery at 14:37 (about 2.5 hours of two lanes). The heartbeat correctly refuses to override a protected stop, the Opus architect lane (5) is OFF under the owner's Claude-reserve policy until 2026-11-02 11:00, and nothing else could lift the stop.
- K's stop was a guard false positive: guardCheck compared RESULT type+item only, while K's four consecutive P0-FALSE-LIMIT results carried four different commits (cf66a12f, 73eaf16a, 175777aa, abc74fbd).
- C's stop was a true loop: five one-minute reviews of .dispatch/status.json between 11:43 and 11:52, each re-deriving "latest READY" from board prose and re-judging stale SHAs.
- The attention policy showed afterMinutes=240. In architect mode the delay is already zero, but the handoff only appended a line that nobody awake was reading. The header said "Ждёт тебя: 12 решения" although all 12 were answered.
- Model-written BOARD stamps are unreliable (a line stamped 13:42 sat in a file last written at 13:18). Machine clock and file mtime are the only trusted time.
- A matching four-result tail never expired in guardCheck, and guardSeen lived in memory: after any board restart a lane whose last four results match was stopped again at once.

## Already done — use as the base, do not redo
- Board 7.3.1 live since 14:37 (verified by the architect and the heartbeat): evidenceKey() inside the repeatSame guard; the matching tail must be younger than 90 minutes; "Ждёт тебя" counts only unanswered and undelegated decisions plus a "Передано архитектору" line and Russian plurals; a red line "Остановлены защитой, ждут разбора: №… (N мин)" from the STOP file age. Original: .tmp/monitor-7.3.0-before-7.3.1.mjs. Copy of the live state: .tmp/monitor-7.3.1-live-1437.mjs.
- Attention policy architect / 5 minutes saved and verified (heartbeat afterMinutes 5).
- P0-MONITOR-ROOT-INTEG (K, bad61a7): provider-limit call-site uses the Codex JSONL classifier only. On disk since 16:09, NOT live (the running board started 14:37). See R5.

## Scope split — one source of truth, no duplicate implementation
- G10-RECOVERY owns crash and stuck recovery: recovery ledger, at most 2 failed attempts per sleep window, exact process identity, "same task+commit+criteria+evidence = one verdict".
- ARCHITECT-OFFLINE-ROUTING owns decision states (pendingOwner, pendingArchitect, decided, applied, deferred, cancelled), architect dispatch and wake, deputy fallback, correlation IDs.
- This task adds only R1–R5 below and the cross-spec acceptance replay. Where a rule needs the G10 ledger, use it; if G10 has not landed, define a small versioned JSON ledger with atomic writes and one writer, and let G10 adopt it.

## Requirements (pure modules and tests first, then minimal wiring; no server restart, no deploy, no Claude-lane start)
R1 Incident ladder and SLA (pure module, injected clock, persisted ledger .tmp/incident-ledger.json; key = lane + task + evidence key; survives board restarts).
- L0 within one poll: classify as guard false positive (distinct evidence), true loop, crash, provider quota, resource wait, or owner-only.
- L1 within 5 minutes: hand the incident to the configured architect target. Deputy = Codex C of the same project. Never auto-start a Claude lane the owner paused; record "architect unavailable (reason)" and route to the deputy.
- L2 no acknowledgement inside the SLA: park the offending task (a visible PARKED record with reason and evidence key; no lane picks it again until new evidence) and cool down 5 minutes.
- L3 restart the stopped lane once on the next independent task (mechanics and limits from G10-RECOVERY). A second guard stop within 2 hours on the same evidence becomes HOLD exactly as today.
- L4 ceiling 70 minutes: anything unresolved becomes a visible "needs a human" item with a recommendation while every lane keeps working on other items.
- MONEY, ACCESS, PROD and DATA stay owner-only: never auto-decided, never auto-approved; the affected task is parked and work continues.
R2 Guard memory: persist guardSeen so a board restart cannot re-stop a lane for an old matching tail; identity = type + item + evidence key (+ changed-files hash when available); tails older than 90 minutes are ignored. Replay the real K and C data above as tests.
R3 Time hygiene: a BOARD or QUESTIONS line stamped later than the file mtime + 2 minutes is flagged "time guessed" and drives no SLA. Every age is computed from the board's own ingestion time or the file mtime. Lane prompts take stamps from the machine clock.
R4 Owner text in plain Russian, no codes, for example "Ошибка висит 12 минут: ревью по P0 ходит по кругу — архитектор смотрит". Settings expose the SLA (default 5 minutes, ceiling 70); the legacy 240 label disappears in architect mode. Same incident = one alert and one spoken line.
R5 Restart gate: a one-command preflight before any board restart: node --check app/monitor.mjs, the monitor test files, the VERSION in the file versus the running board's version, and a plain-Russian list "после перезапуска включится: …" derived from the diff against the last reviewed SHA of app/monitor.mjs. The restart launcher (launch\restart-server.ps1) calls it and aborts on failure or on an unreviewed change unless the owner passes an explicit override. Why: app/monitor.mjs changed on disk at 16:09 while the running board still executes the 14:37 code; the next restart would silently activate whatever is on disk.

## Slices for K (one review per SHA; do not displace OWL-NAMES-VABES, W94 or W91 slices already in flight)
- SLA-1: R1 pure incident ladder, ledger, classifier, plain-Russian text builder, K and C replays. No wiring.
- SLA-2: R2, R3, R4 wired into monitor.mjs behind tests. No restart.
- SLA-3: R5 preflight script and launcher hook.

## Acceptance (offline, fake executors and a fake clock)
- K incident replay: four IMPLEMENT results with different commits are not a loop.
- C incident replay: five identical reviews of one file are a loop; result is park plus one restart on another task.
- A board restart with an old matching tail does not stop a lane.
- Architect target OFF by policy: the incident goes to the deputy and no Claude lane is started.
- The 5-minute SLA and the 70-minute ceiling fire on the fake clock; owner-only kinds are never auto-resolved.
- Future-stamped lines are flagged and drive no SLA.
- Answered and delegated decisions never appear as "waits for you".
- Preflight fails on a syntax error, on a failing test and on an unreviewed monitor.mjs change; passes on the reviewed state.
- A mutation check for every rule above.

## Reporting
Implementer K (Cursor) in an isolated worktree; reviewer C (Codex, one verdict per SHA); the architect samples. BOARD DONE record with branch, SHA, tests, and what is NOT runtime-verified. Runtime activation = release kit, the restart-gate preflight, and one owner restart of the board.
