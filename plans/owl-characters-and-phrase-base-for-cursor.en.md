# W113 — Owl characters as "people" + three speech types + per-owl phrase base (owner 01.11) — canon for voices

## Three speech types
1. **Minion babble** — unintelligible owl-gibberish while working/playing (per-owl timbre).
2. **Funny human banter** — short jokes between owls about real moments, e.g. owner returns after a long absence: «О, смотри, пришёл!» — «Интересно, где он шлялся?» — «Тсс, он всё слышит!».
3. **Normal human speech** — to the owner (Vabes mainly), clear and polite (persona settings apply).

## Characters (voice is cast to fit each one)
| Owl | Personality | Speech habits | Voice brief |
|---|---|---|---|
| **Vabes** | boss, proud, theatrical, secretly caring; loves order and praise | "Так, команда!", grand announcements, sighs dramatically | warm confident baritone/alto, leader energy |
| **Bid** | calm mechanic, laconic, dry humour, loves buttons and coffee breaks | short phrases, "Сделано.", "Не трогай рубильник." | low, relaxed, slightly husky |
| **Ada** | workaholic coder, fast talker, coffee addict, ignores pranks | rapid, "Минуту, коммичу!", tech slang | quick bright mid voice |
| **Ori** | organiser, list-maker, wants the crown, a bit bossy | "Пункт первый…", counts things, schedules | crisp, precise, slightly nasal |
| **Evi** | suspicious security owl, sarcastic, protective of the team | "Подозрительно…", "Кто это сделал?" | cool, sharp, low-key |
| **Sofa** (kid) | little nerd, quotes docs, shushes everyone, sleepy | "Вообще-то в документации…", "Тссс!" | small, soft, clever |
| **Pip** (kid) | chaotic meme-lover, loud, snacks, panics | squeaks, "Ой-ой-ой!", giggles | high, bouncy |
| **Patch** (kid) | duct-tape optimist, everything "сейчас починю" | "Изолента решает!", hums | high, cheerful, slightly raspy |

## Phrase base (generate once, reuse forever)
Per owl, RU/EN, stored in the phrase bank (W97/W112): action lines (for every action in the library), pre-action lines (before starting: "Так, сейчас…"), process lines (during work), reaction lines (GO/NO-GO/tests/limit/fire/owner returns), banter pairs (A says → B answers), babble set. Runtime: look up by id/text hash; ElevenLabs is called ONLY for phrases missing from the base (daily cap, owner-visible counter); dynamic names/numbers → text bubble only.
Next step (after Monday): write the full phrase lists per owl from W110 scenes, owner reviews, then one-time generation after the cost check.


## Owner follow-up 2026-11-01 — shared identity and Teacher context

This section supersedes conflicting earlier personality/voice statements above. Follow the current eight-hero registry, not the historical five-character edition. Names stay Latin in every display locale. Sofa is the twins' older sister. One personality, voice identity and line bank serve 2D/3D; no skin multiplier and no new agent workers.

The text/data packet is at docs/characters/BIBLE.md, VOLUME-2.md and REPORT.md; machine data at docs/characters/cast.json, data/voice/{lines.jsonl,owlish.json,scenes.json,events-map.json,voice-casting.json,teaching-playbooks.json,budget.json,generation-manifest.json} and data/tamagotchi/. There are 320 bilingual semantic lines (181 Vabes), 64 teacher lines, 8 greetings, 240 written babble concepts, 20 two-variant scenes and 12 teaching topics. This is not an audio or runtime readiness claim. Existing local greeting samples are a separate artifact, not final auditioned casting.

Two manner choices (calm-witty/comic-team) are independent from Teacher context, intensity, volume, language, audience and existing calm/balanced/active or on/quiet/off settings. Mentor context pauses decorative banter, points to a concrete issue, explains one next step and lets the learner try. Age/experience changes explanation depth, not truthfulness. Do not force Ada to work without sleep or make juniors incapable of useful work. Strong comedy remains possible without humiliating the learner.

Event mappings explicitly distinguish observed fields, missing validated adapters and proposed UI hooks. A REVIEW event is not GO; new commit is not tests passed; an iteration cap is not provider quota. Scene turn.hero owns the referenced line; suppress duplicate generic event announcements while a scene owns playback. Decorative props never command agents. Preserve the owner's critical-wake preferences and saved quiet settings.

Offline playback of known masters is free of new generation, but unknown text still needs chosen synthesis or text-only fallback. ElevenLabs is TTS, not the reasoning/knowledge model. No automatic cache-miss spending. No batch generation before text/casting/cost approval; generation-manifest currently forbids it. Next bounded implementation uses existing Cursor K after its current claim, with fake event sources and one shared audio queue; no server restart, publication or new workers authorized by this packet.
