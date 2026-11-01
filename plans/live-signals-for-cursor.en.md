# W100 — Live signals between owls, lanes, projects and models + scene babble voices (owner 01.11) — P1, near future

Extends W96 B-3 (lines owl → cards), W97 (team layout), W99 (scenes).

## S-1 Real signals only, made visible ("magic" particles)
Every animated signal on the main screen corresponds to a real event read from BOARD/loop state/logs. No decorative fake traffic.
| Signal | Real source | Direction | Colour (token) |
|---|---|---|---|
| Task / data | CLAIM, queue item taken, prompt sent to a model | architect → builder lane / lane → model | cyan `--sig-task` |
| Code / commit | commit, READY FOR REVIEW | builder → reviewer | violet `--sig-code` |
| Review verdict | REVIEW GO / NO-GO | reviewer → builder (+ architect) | green GO / amber NO-GO |
| Tests | test run start/result | tester ↔ lane | blue run, green pass, red fail |
| Decision | ARCHITECT DECISION, owner GO | architect / owner → all bound lanes | gold `--sig-decision` |
| Limit / guard | quota warning, STOP/HOLD | guard → lane | red-orange, pulsing |
| Sub-agent | sub-agent spawn/finish (W95 evidence) | parent → owlet | soft white |
| Heartbeat | model/CLI process alive (ping) | lane → model chip | faint dot every 10–20 s |

- Visual: a glowing comet with a short trail travels along the existing branch line (bezier), 0.8–1.4 s, arrival = small burst on the target card/owl; the receiving owl reacts (catches the scroll, nods).
- Hover a signal or its target → tooltip with the real event (type, project, lane, time, ID); click → the BOARD line / panel.
- Legend in the corner (collapsible) explains colours. Colours readable in light and dark themes; colour is never the only cue (icon in the burst).
- Rate: batch bursts (max 6 signals in flight, then a "+N" pulse); off-screen/hidden tab paused; reduced motion → line flashes instead of comets; quiet/night → slower, no sound.
- Source: `app/lib/signals/derive.mjs` turns BOARD lines + loop status into typed signal events (pure, fixture tests); renderer in a separate module, one rAF loop shared with owls.

## S-2 Scene babble voices (for W99 scenes)
- Each owl has a small set of quiet "owl gibberish" clips (minion-like): chatter, laugh, grumble/"hate", tease, gasp, "ух!", cheer — 6–8 clips per owl, 0.5–2 s, generated ONCE in the owl's ElevenLabs voice (or with sound effects) into the phrase bank (W97-C), never regenerated.
- Volume very low (≤0.12), no babble in quiet/night mode or during an alert, setting «Болтовня сов: выкл / тихо / обычно».
- Scenes choose clips by mood (funny / quarrel / work / prank / boss calms or yells); real words appear only in bubbles.

## Routing / PASS
- Signal taxonomy, colours and choreography: strong model (opus) review.
- Cursor K: derive.mjs + fixtures first (pure), renderer after W97-A layout; babble clips with W97-C bank.
- PASS: every rendered signal maps to a real event ID in tests (no event → no signal); browser check with a recorded BOARD fixture replay: correct colours/directions, no overlap, ≤6 in flight; owner live test while loops run.
