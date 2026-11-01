# Owl communication style ("Манера общения") — spec + ready module (owner request 2026-11-01)

Owner: a setting for the owl's manner — polite, cheeky, "быдло", plus one funny and one stern; the funny one has funny behaviour patterns; she should take an interest in the owner when talking; everything tunable in Settings so each customer shapes their own assistant.

## Ready (reference implementation, tested)
`plans/owl-persona/owl-persona.mjs` + `owl-persona.test.mjs` — pure module, no I/O. `node --test plans/owl-persona/owl-persona.test.mjs` → 12/12.
- Styles: `polite` Любезная · `cheeky` Наглая · `street` Пацанская («быдло», slang without profanity) · `funny` Прикольная · `stern` Суровая · `neutral` Нейтральная. Default `polite`; old B-2 `tone` maps warm→polite, neutral→neutral, strict→stern.
- Intensity 1–3. Traits 0–3 with per-style defaults, user-overridable: curiosity (check-in questions), initiative, humor, verbosity, formality (ты/вы).
- `personaPrompt(settings, lang)` → style + traits + GUARD (guard always last: no insults, no profanity, facts unchanged, alerts plain).
- `pickLine(event)` — canned lines for greet/idle/done/stuck/night/morning; decision/limit/error always neutral.
- `pickCheckIn(context, settings, now, state)` — "she takes an interest": start / after-done / long-idle / evening / after-decision; caps by curiosity (0 never … 3 → 8/day, ≥12 min apart); silent in quiet hours, alerts, owner speaking.
- `motionProfile` (idleRate, talk, blink, walk, brow, gesture weights) and `pickPrank` for the funny style: peekaboo, moonwalk, fake-sleep, drumroll, mirror, head-360 — each with its own cooldown, toggle "Шалости".
- `voiceHints` — ElevenLabs stability/style/speed per style.

## TODO (implementer; owl-chat.js / owl-brain.mjs / vabes-owl.js are chief-architect + Codex «manners» files → CLAIM first, small diffs)
1. Land the module as `app/lib/owl-persona.mjs` (+ test) in a branch from loops-main; merge with B-2 `owl-settings.mjs` (keep `tone` readable).
2. owl-brain: append `personaPrompt()` to the Gemini system prompt; merge `voiceHints()` into TTS voice_settings (user overrides win).
3. Settings → «Голос и мозг совы» → new card «Манера общения»: 6 style cards with a «Послушать» sample (pickLine('greet') via TTS), intensity slider, five trait sliders with the RU descriptions from `TRAITS`, toggle «Шалости» (funny only), button «Сбросить к стилю».
4. Motion: map `motionProfile()` and prank ids onto the rig (Codex manners work owns the gestures — coordinate; unimplemented pranks are skipped, never faked).
5. Check-ins: call `pickCheckIn` on board open, after a result, after 40 min idle, at 21:00 local; respect OWL-1 speech limits (≤3 s voiced, rest in the bubble).
PASS: tests green; each style audibly/visibly different; alerts identical across styles; no profanity; settings persist and migrate.
