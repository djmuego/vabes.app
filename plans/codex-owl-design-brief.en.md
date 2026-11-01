# Codex strong-model brief — owl team design pack (W94/W95/W97/W99/W100/W102) — owner 01.11

Why this brief exists: the owner says Codex is the only strong model available right now, and last time Codex under-delivered because the brief was vague. This brief is exact. Do the DESIGN, not the code. Cursor implements from your output.

## Inputs you must read (references)
- Specs: plans/owl-family-handoff-for-cursor.en.md (W94), plans/owl-clan-subagents-for-cursor.en.md (W95), plans/owl-team-voices-for-cursor.en.md (W97), plans/owl-scenes-for-cursor.en.md (W99), plans/live-signals-for-cursor.en.md (W100), plans/owl-roster-and-modes-for-cursor.en.md (W101 modes), plans/owl-five-perches-behaviour-for-cursor.en.md (W102 — canon for roster/perches), plans/owner-night-2-for-cursor.en.md (N2-1/N2-2), plans/owl-bubble-approvals-for-cursor.en.md (W96).
- Rigs and motion that exist today (use only these parts, don't invent bones): widget/vabes-owl.js (custom element, setEmotion, wave, draw), app/mascot/theme-art.js (data-part: head-lift, head, gaze-left/right, lid-left/right, mouth, wing-left/right, core-halo, anchor-light), app/mascot/theme-motion.js, site/public/assets/owl.svg (ids head, left-wing, right-wing, pupils, lids, mouth, eye-glow).
- Persona rules: plans/owl-persona/owl-persona.mjs (CRITICAL events stay neutral, pranks with cooldowns).
- Real event sources: BOARD.md line types (CLAIM, READY FOR REVIEW, REVIEW … GO/NO-GO, ARCHITECT DECISION, OWNER GO, STOP/HOLD, quota), loop state from app/managed-loop.mjs and app/monitor.mjs.
- Visual tone: premium, calm, kid-safe humour; reference feel = Pixar shorts / minions banter, but subtle (desktop app, owner works next to it).

## Deliverables (files, exact format)
1. `plans/design/owl-choreography-v1.json` — for each behaviour in the W102 matrix and each of W99 scenes 1–16: `{ id, trigger: {type, boardPattern|loopState}, cast: [roles], seats: {role: perch}, steps: [{t_ms, role, action: one of fly|land|gesture|bubble|sound|signal|pose, params}], duration_ms ≤ 8000, cooldown_s, modes: [focus|normal|relax|night], persona: [..], interruptible: true }`. Actions may use only existing rig parts.
2. `plans/design/owl-flight-v1.md` — flight curve (bezier control rule), speeds, landing flare = 3–4 wing beats with amplitudes and timings, hover, fold; exit/enter edges for handoff (W94); reduced-motion variant.
3. `plans/design/owl-layout-v1.md` — nest + 4 perches coordinates as % of the dashboard area for 1280/1440/1600/1920 and 390 mobile; collision rules with cards and the alert bubble; line anchor points (owl ↔ cards ↔ owlets).
4. `plans/design/signal-palette-v1.md` — W100 signal types → CSS tokens for dark and light themes with contrast check, icon per type, comet timing, max in flight.
5. `plans/design/owl-voice-casting-v1.md` — per owl: voice brief, 3 ElevenLabs voice candidates (names/IDs from the account voice list, read via the local op — key never printed), settings (stability/style/speed within owl-persona voiceHints ranges); babble clip list (6–8 per owl, text prompts for generation, durations); phrase-bank list (~40 ids per owl × RU/EN with exact texts, kid-safe).
6. `plans/design/owl-design-acceptance.md` — 20 concrete owner test steps (exact action → expected result).

## Rules
- Every behaviour must name the real event that triggers it; idle scenes only in normal/relax; focus mode = work loops only; night = sleep.
- Timings in ms, no vague words ("smoothly", "nicely") without numbers.
- No code changes in app/** or widget/**; no deploy; no secrets; no paid generation (casting = choose candidates only).
- When the design is done: BOARD line `READY FOR BUILD OWL-DESIGN-PACK v1 <sha>` and split into Cursor tasks (NEEDS BUILD …) in the W102 order: mapper → seating/flight → signals → scenes → voices.
- Self-check before finishing: validate the JSON (node -e JSON.parse), every trigger maps to a BOARD/loop pattern, every action uses an existing rig part, durations ≤ 8000 ms.
