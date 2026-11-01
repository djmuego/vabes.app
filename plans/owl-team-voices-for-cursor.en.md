# W97 — Owl team on the main screen + own ElevenLabs voice per owl + phrase bank (owner 01.11) — P1, near future

Extends W94 (family/handoff) and W95 (clan roles, owlets). Owner: the main screen feels empty; put the team of owls there, alive like tamagotchis, each with its own voice.

## A. Layout and life on the main screen (Overview)
1. Main white owl (architect) in the centre, larger. Team owls (builder, reviewer, tester, and future hires) placed symmetrically around it on an arc (2 left / 2 right for 4; scales to N, max 8 visible, rest as "+N").
2. States from real data (W95 bindings): **busy** (lane running — typing/reading animation, small activity icon), **waiting** (decision pending — looks at the main owl), **idle** (tamagotchi idle: blink, preen, look around, short hop), **offline** (dimmed, sleeping).
3. Interactions between owls are driven by real events only, max one per 20 s on screen:
   - handoff: builder passes a scroll to reviewer (READY FOR REVIEW);
   - "argument": reviewer and builder exchange two short bubbles on NO-GO (text from the verdict, ≤40 chars each), main owl nods on the next architect decision;
   - tester owl holds a timer while tests run; celebrates on PASS;
   - owlets (sub-agents) link to their parent with the same branch lines as cards (W96 B-3).
4. Lines owl ↔ cards ↔ owlets give the screen its "network"; animate only the active ones.
5. Performance: one rAF loop for all owls, pause off-screen/hidden tab, reduced motion → static poses, quiet/night (W91) → no sound, minimal motion.

## B. Voices: one ElevenLabs voice per owl, same voice for RU and EN
- Use a multilingual ElevenLabs model so one voice speaks both languages naturally.
- Casting proposal (architect default; owner can swap after audition — 3 candidates per owl in Settings → Совы → Голос):
  | Owl | Role | Voice brief |
  |---|---|---|
  | Sofa (white, main) | Architect | female, warm, calm, confident, mid pitch |
  | Cybra (robot) | Builder | male, low, dry humour, steady |
  | Perla (hologram) | Reviewer | female, light, precise, slightly playful |
  | Owl 4 (to be drawn) | Tester | male, young, energetic |
  | Owlets | Sub-agents | no speech, tiny chirps only |
- Voice IDs live in project config (not secrets). The API key is read only by the local server from the OS store; never printed or committed.

## C. Phrase bank — don't pay twice for the same words
1. `app/voice/bank/<owl>/<lang>/<phraseId>.mp3` + `app/voice/bank/manifest.json` (phraseId, text, owl, lang, voiceId, model, settings, sha256(text+voice+model+settings), chars, createdAt).
2. Base set per owl × RU/EN (~40 phrases): greetings, "готово", "нужен ваш ответ", "лимит близко", "тесты прошли/упали", "ревью: GO/NO-GO", "доброе утро/спокойной ночи", call-sign replies to «Вайбис», short reactions for tamagotchi moments. Sizing ≈ 4 owls × 2 langs × 40 × ~40 chars ≈ 13k characters once.
3. Runtime: line requested → look up by phraseId or hash → play the file. Cache miss → generate once via the local server op, save, reuse. Dynamic text (names, numbers, IDs) → text bubble only, or compose from fixed fragments; never regenerate per event.
4. Budget guard: daily generation cap (default 2,000 chars/day), counter visible in Settings; over cap → text only. No generation in quiet/night mode.
5. Generator script `tools/voice-bank/generate.mjs --owl sofa --lang ru --only-missing --dry-run` prints count and characters before spending.

## D. Landing site (first slice, small)
- Done by Claude 01.11: the site now plays `site-v2/assets/voice/<owl>-<lang>.mp3` when present (listed at build time in owls.js) and **no longer uses the robotic browser voice for Russian** (RU = text only until the file exists; EN keeps browser TTS as fallback).
- To do: generate 6 files (sofa/cybra/perla × ru/en) from the exact LINES texts in site-v2/src/v2.js with the chosen voices, put them in site-v2/assets/voice/, rebuild. Then deploy only on owner GO.

## Routing
- D (6 landing files) — first, right after N2-1 and W96 B-1; ≤700 characters total.
- C (bank + generator) — Cursor K, with OWL-3 sound work (same ElevenLabs local op).
- A (layout/choreography) — strong model (opus) designs the role/event table and layout; Cursor implements; together with W95.
## PASS
Bank: tests for lookup/hash/miss→generate (fake provider)/cap/no-secret-logging. Landing: RU click plays the file, no speechSynthesis call in RU (Claude's browser check passes today). Main screen: 4 owls + 3 owlets render symmetrically at 1280/1600/1920 with no overlap; owner live test of voices.
