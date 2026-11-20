# Grok live operations checks

Read-only operational comparisons of the Vabes dashboard against project BOARD.md files. New checks are appended below; existing content is not rewritten.


## 2026-11-20 17:45:27 +08:00 — Grok live operations check

Read-only follow-up versus the 15:45:17 / 15:57:56 +08:00 baseline. Sources: GET http://127.0.0.1:7090/api/status at 17:44:59 and 17:45:27 +08:00 (Vabes 7.3.2, monitor up since 15:29:30 +08:00); GET /api/history at 17:44:58 +08:00 (20s timeout, 1981 events, 662 today, 12 since 15:57); GET /api/lane?n=11,12,13,14,15,16,19,20 at 17:45:27 +08:00; BOARD.md and loop.log mtimes/tails below. No POST, no /api/control, no cycle start/stop.

### Changes since 15:57:56 +08:00

- Dashboard summary: working 1→0, idle 2, cap 1, stopped 20, stuck 0→1, unitsToday 650→662. Source: /api/status 15:57:56 vs 17:45:27.
- Machine: RAM free 3→7.1 of 24 GB; CPU 26%→48%; slots 1 and 2 still not busy. Source: /api/status 17:44:59.
- Lane 15 (katusha.halp / PM6b): working → idle, process still alive. After AUDIT 15:56:14 it logged a NONE (no report) at 15:58:13, then recovered. Later IDLE results at 15:59:48, 16:10:41, 16:21:10 (MODULE_DONE, focuses fresh since 15:49–15:58 PASS on caeb54b), 16:41:42 and 17:22:40; log then "idle - sleeping 80 min". Source: /api/history 17:44:58; /api/lane?n=15 rawTail; loop.log mtime 17:22:40 at D:\project\katusha.halp\tools\cursor-loop-mod-6b\logs\loop.log.
- Lane 19 (katusha.halp / PM9a): still idle, process alive; evidence-backed progress. AUDIT PASS focus-1 at 16:30:12 (mocked telegram tests 31 green, full suite 204 pass on caeb54b) and focus-2 at 16:32:24 (webhook before session guard). Then IDLE through 17:16:03 ("next-due focus-3 ~19:12"); log "idle - sleeping 40 min". Matching BOARD entries 16:29 and 16:32. Source: /api/history; /api/lane?n=19; D:\project\katusha.halp\BOARD.md mtime 17:04:02 +08:00; loop.log mtime 17:16:03 at tools\cursor-loop-mod-9a\logs\loop.log.
- Lane 14 (katusha.halp / D1 DESIGN): idle → dashboard state stuck. Process still alive, power=on, last result still IDLE 15:48:56. Log has not grown (mtime still 15:48:56, size 160836) and ends "idle - sleeping 180 min", so the next scheduled wake is about 18:48:56. The 117-minute "log silent / restart" alert is likely a long idle backoff after MODULE_DONE HOLD, not a confirmed crash. Source: /api/status and /api/lane?n=14 at 17:45:27; D:\project\katusha.halp\tools\cursor-loop-implement\logs\loop.log mtime 15:48:56.
- Lane 20 (katusha.halp / PMV0): still cap, process alive. Last useful AUDIT remains 10:12:08 (historical for new work). Log kept writing cap-sleep lines every 30 min; last 17:17:18. Source: /api/lane?n=20; loop.log mtime 17:17:18 at tools\cursor-loop-mod-v0\logs\loop.log.
- Lanes 1–13 and 16–18 / 1000–1002 / 1003: no cycle-state change versus 15:57 (Luna and WebMoon still stopped with historical Nov 18–19 logs; Red Hub 11/13 stopped after the 15:29 power interruption; 12 still stopped/off after P1-03-r3 blocks; Vabes loops still stopped; Sofa still hold since 2026-11-02). Loop.log mtimes unchanged for those paths.

### Discrepancies (dashboard vs BOARD vs project cards)

- Lane 14: dashboard attention says stuck, "лог молчит 117 мин", action restart; loop.log says a planned 180-minute sleep after "no eligible unit" / MODULE_DONE HOLD. Bottlenecks also list №14 among "fallen or hung" lanes.
- Project cards are unchanged and stale versus live evidence: Luna and Red Hub updated 2026-11-19 00:20; WebMoon 2026-11-19 00:31; katusha.halp 2026-11-10 12:55 +07:00 (ageMin 14631); Vabes 2026-11-18 17:30. Source: /api/status projects[] 17:44:59. katusha and Vabes BOARD.md were written today (17:04:02 and 17:44:57).
- WebMoon BOARD.md (mtime 2026-11-19 00:24:14, last architect note 00:30: "Lane C restart not needed — its next idle wake picks this up") still disagrees with lanes 6–10, which have not woken in ~40 hours (historical logs).
- Red Hub card still says lane C has no review work; lane 12 last result is still BLOCKED MODEL_STRONG P1-03-r3 at 03:48:33, with both "turned off by button" and "stopped by protection" alerts. BOARD.md mtime still 15:30:31; no new Red Hub BOARD lines since the baseline. Owner ACCESS items (candidate push, test-bot token) remain open on the card.
- Vabes card still says Cursor K is implementing the split chat window; lanes 16/1002 last ran IDLE at 14:58:13 and stay stopped. Meanwhile D:\project\vabes.app\BOARD.md received many manual Codex CLAIM/DONE/HANDOFF lines through 17:44:57 (MCP status helpers, tablet report, readiness card, materials, voice, chat-sound). That is manual BOARD progress, not a running managed loop.
- Luna card still says lane O "works on other projects"; lane 5 remains stopped since 2026-11-19 00:27:17. Official Luna BOARD.md was not found at D:\project\AI-Assistant-Luna\BOARD.md. Dashboard bottlenecks still list Luna 1–4 as fallen, contrary to the card (intentional stop, no tasks).
- Stale inIteration=true on stopped, dead processes: WebMoon 8, Vabes 17 and 1000. Source: /api/status 17:45:27. Already noted on Vabes BOARD at 16:46:25 (DONE MCP-CYCLE-STALE-ITERATION-1120), so the dashboard flag itself has not been cleared.

### Other machine / dashboard notes

- Log sync still warn: lanes.json Path is NULL, copied=0. Sync timestamp 17:44:33, sizeAt 16:14:32 (was 10:01:20 at 15:57). D:\project\logs\lanes.json is still missing. Source: /api/status logs.sync 17:44:59.
- /api/history succeeded within 20s.
- Monitor port remains 7090 only (historical from 15:32 BOARD note and earlier port scan; not re-scanned in this follow-up).

### Smallest next actions for the owner (not performed here)

- Do not restart lane 14 before ~18:48 +08:00 unless the process is actually dead; the log scheduled a 180-minute sleep.
- Leave lanes 15 and 19 idle; 19 may run focus-3 around 19:12. Leave 20 at its daily cap.
- Do not blindly restart Red Hub 12 (P1-03-r3 still needs a strong-model / rework decision). The candidate git push and test-bot token are still owner-only.
- If the CRM permission stacked review should continue, start WebMoon Codex (8) later; the 19.11 "it will wake itself" note is historical and did not happen.
- Do not start Sofa (1003, hold). Do not start every stopped lane at once even though free RAM improved to 7.1 GB.



## 2026-11-20 19:02:35 +08:00 — Katusha lane 14 wake + readiness evidence check

Read-only. No POST, no /api/control, no cycle changes.

- Lane 14 (D1 DESIGN) WOKE after its 180-min sleep and is working: /api/lane?n=14 at 19:01:44 +08:00 — state working, power on, procAlive true, inIteration true, doneToday 97. Source: /api/lane?n=14.
- loop.log (tools\cursor-loop-implement\logs\loop.log): iterations 5-7 ran 18:5x-19:02 — newest 19:02:11 "iteration 7 end exit=0 RESULT: AUDIT lane-14 D1-focus-6 PASS ... bun-test 204 typecheck green caeb54b". BOARD.md has matching AUDIT lane-14 D1 focus-1..6 entries 18:49-19:02 (all PASS, HEAD caeb54b, lane HOLD / MODULE_DONE). Sources: loop.log, katusha.halp\BOARD.md.
- Lane 15 (PM6b): loop.log 18:57:43 "IDLE lane-15 all PM6b audit focuses fresh (<6h since 15:58) MODULE_DONE caeb54b", sleeping 10 min. BOARD focuses 1-5 PASS 15:49-15:58 on caeb54b. Matches baseline.
- Lane 19 (PM9a): loop.log 17:57:30 "IDLE ... no eligible unit", sleeping 80 min (next wake ~19:17, not 19:12). BOARD: focus-1 PASS 16:29, focus-2 PASS 16:32 (31 Telegram tests, 204 full on caeb54b). Focus-3 not yet re-audited since 13:12 (due ~19:12-19:17).
- Readiness: no dedicated Katusha Help readiness doc/section found in katusha.halp or vabes.app docs (only MCP-READ-1 evidence and VABES-READINESS-1119 docs, which cover Vabes). Therefore audit evidence for #15/#19/#14 cannot be matched against a counted-evidence list; gap: no counted readiness list exists. Audit-not-yet-counted: lane 19 focus-3 re-run, lane 14 focus results of 18:49-19:02.


## 2026-11-20 20:29:43 +08:00 — Piper default voice integration (Grok)

Source: owner task t94u / plans/vabes-architect-delivery-day-1119.en.md ("Grok — local and background message playback"). BOARD claim GROK-PIPER-DEFAULT-1120 (19:21:57). Live app, monitor, cycles and primary checkout were not touched; no paid API was called.

- **Branch / worktree:** `grok/piper-default-1120` in `.worktrees/grok-piper-default-1120`. Base `codex/voice-cpu-playback-1` `91f9a95b14bc2dc0b7c747d003b6a4f76283113e` (voice GO 99fb478 lineage). Commits `03b45a9446a2f3ed6cd53e8aea03ff5062776802` (code + evidence) and `5344695208859c25370023c3f153fc807bd8d795` (pinned format-patch).
- **Files (all new):**
  - `tools/voice-cpu-pilot/message-background-handoff.mjs` (43 lines)
  - `tools/voice-cpu-pilot/message-background.test.mjs` (174)
  - `tools/voice-cpu-pilot/message-background-browser.mjs` (238)
  - `docs/audit-2026-11-11/evidence/GROK-PIPER-DEFAULT-1120.{en.md,json,index-html.patch,patch}`
- **Finding:** local Piper was already the default in the reviewed voice overlay, and ElevenLabs was already reachable only by an explicit selection with no automatic paid fallback. The page still stopped message audio on `visibilitychange` when the document was hidden. The chunk queue itself is driven by the Audio `ended` event and does not depend on rAF or visibility-gated timers.
- **Exact page patch:** a 1-line change on the pinned common preimage `8a5b413b8d8c5d2620e367e9caf81e76eb129f744d2cb8fa18f4b0c6959d13b6`. It removes `document.addEventListener('visibilitychange',()=>{if(document.hidden)stopChatMessageSpeech();});`. `pagehide`, Stop, supersede, provider change and project or chat switch still cancel.
  - Patch: `docs/audit-2026-11-11/evidence/GROK-PIPER-DEFAULT-1120.index-html.patch`, SHA256 `72d95dbe56c1606ffd1409096503d03a279bd7b4e11c151bfaa2a9ac13ae59b0`.
  - Resulting `app/index.html` SHA256: `6411b49db8c1cbe3396c9cbdc66db3b4cea854b7c57bf3f67bc9a70d7dbb33ec`, verified with `git apply` in a scratch repo. Re-applying the patch is refused.
  - Branch patch: `docs/audit-2026-11-11/evidence/GROK-PIPER-DEFAULT-1120.patch` (format-patch of 03b45a9), SHA256 `ab692897d591367262a9e3be5515c18ecbbacc9c7f64ee21964c0d73df0d2e5f`, 60615 bytes. A reverse `git apply --check` passes.
- **Tests:**
  - Baseline on 91f9a95 before the change: `node --test pilot.test.mjs message-playback.test.mjs message-control-handoff.test.mjs message-project-nav.test.mjs` ran 42 tests: 39 PASS, 0 FAIL, 3 SKIP (real-model tests).
  - `node --test tools/voice-cpu-pilot/message-background.test.mjs`: 8/8 PASS. The same file against the unpatched page gives 3 PASS and 5 FAIL, so the tests detect the defect.
  - All five focused files with `VABES_PILOT_REAL=1 VABES_PILOT_BROWSER_CHANNEL=msedge VABES_MESSAGE_BROWSER=1`: 50/50 PASS, 0 SKIP. This includes the real Piper worker and Edge tests.
  - `VABES_BG_MODE=emulated node tools/voice-cpu-pilot/message-background-browser.mjs <preimage> 8a5b413b… <out>` with Edge 157 and the real Piper Denis CPU worker: 5/5 PASS.
  - The full app suite was not rerun, because no app source changed.
- **Background / minimized evidence:**
  - Emulated-hidden real Edge run, unpatched control: the page pauses the audio and resets the button on hide, which reproduces the defect.
  - Patched page, tab-switch emulation: `currentTime` advanced 3.67 s in 3.67 s wall while hidden, and chunks 2 and 3 were synthesized, started and ended while hidden.
  - Patched page, switching away while synthesis was pending: the first chunk started while hidden and all 3 chunks completed.
  - Real desktop, about 19:44 (console capture of the same harness line): Win32 OS minimize gave `hidden` for 10/10 samples, audio advanced 3.65 s in 3.67 s wall, and chunks 2 and 3 played while minimized. A second Edge window covering the page made it `hidden` with focus lost, and playback progressed and completed. That run's JSON was overwritten by later runs.
  - Real desktop reruns at 20:0x were inconclusive. Windows reported every new Edge window hidden from launch and trusted clicks did not land; the display was probably off or the window occluded. Raw output: `.tmp/grok-piper-default-1120/browser-desktop.log`.
  - Edge on this PC does not hide tabs created through CDP, so a true browser-native tab switch was only emulated.
- **Stop evidence:**
  - Real Edge + Piper: manual Stop paused the audio in 7 ms (6–9 ms on the desktop runs), with 0 new `/api/tts` requests afterwards and the button reset. Supersede paused the old message, and closing the page caused 0 further synthesis.
  - Node tests: a late WAV arriving after Stop never plays, the blob URL is revoked and no further chunks are requested.
- **Mic/call separation:** the transform refuses to run unless the four live teardown anchors are byte-identical before and after: `attachOwlChatVoiceLiveDocumentLifecycle`, its pagehide handler, the browser-call `onHidden` and planning dictation. In tests, hiding the page still releases the live call session while message audio continues. Message Stop never calls `CHATS_VOICE.stop` or `CHATS_TTS_BRIDGE.cancel` (0/0 in both the node and Edge runs).
- **Offline evidence:**
  - The Piper worker keeps its Python audit hook, which denies sockets and subprocesses. It runs on CPUExecutionProvider only with 2 threads, and the model hash is checked.
  - The browser fixture runs under a self-only CSP against a loopback-only server. Requests reached only `/fixture`, `/api/tts`, `/voice-cpu-pilot/{message-playback,client}.mjs` and `/blank`: 0 `/api/owl` requests, 0 unexpected paths, 0 page errors, 0 `speechSynthesis` calls.
  - ElevenLabs was mocked only and never synthesized. The Windows network adapter was not disabled, because the remote session needs it.
- **Unverified:**
  - Human listening (all runs muted).
  - A real browser-native tab switch and minimize in the owner's own Edge or the Vabes desktop shell on the composed build.
  - Edge sleeping tabs over long gaps between chunks.
  - Integration into live `app/index.html` and the monitor, which is left to the integrator or shared release owner after Codex voice review.

## 2026-11-20T22:54:23.6537521+08:00 - Piper native evidence coordination (Grok)

Source: D:/project/vabes.app/BOARD.md (lines 5914, 5922, 5962 and the new COORDINATION REQUEST GROK-PIPER-NATIVE-EVIDENCE-1120). The independent review GO 3209d58 and the staged overlay d09fbad1 remain emulation-only for visibility. Native tab switch, minimize, occlusion, post-return Stop, real call/dictation teardown and human listening are still missing. A coordination request was posted to the browser reviewer and Codex voice. Slot status read-only: heavy-1.lock: free; heavy-2.lock: owner=vabes-k pid=28664 since=2026-11-20T21:37:51; free RAM GB: 6.2. No heavy run by Grok.

## 2026-11-20T23:51:48.6679021+08:00 - BLOCKED: Piper native evidence (d09fbad1)

Source: D:/project/vabes.app/BOARD.md (BLOCKED GROK-PIPER-NATIVE-EVIDENCE-1120) and machine-slot.ps1 -Status. No approved disposable instance for d09fbad1, and no reviewer reply since 22:54:23. Slots: heavy-1.lock: owner=webmoon-qa-f-browser-1120 pid=41232 since=2026-11-20T23:49:44; heavy-2.lock: owner=vabes-k pid=28664 since=2026-11-20T21:37:51; free RAM GB: 2.95. No interactive browser is available to Grok. No measured native evidence; no emulated rerun. Checklist for a real session: GROK-PIPER-NATIVE-EVIDENCE-1120-checklist.ru.md.
