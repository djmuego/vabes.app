# W112 — Three speech modes per owl + voice choice incl. custom ElevenLabs voice ID (owner 01.11)

## Three speech modes
1. **Human speech** (RU/EN) — owl talks to the owner (Vabes/architect live TTS) and short human lines between owls.
2. **Per-action lines** — for every action/scene of the action library a short line, generated ONCE with ElevenLabs, saved in the phrase bank (app/voice/bank/<owl>/<lang>/<id>.mp3), never regenerated.
3. **Base "creature" speech** — minion-style babble/play sounds (happy, angry, laugh, cry, scared, surprised, sleepy, mumble, call, yell), one base set per owl, generated once.
All quiet by default, night muted, generation only after the owner OKs the total character count.

## Voice casting (architect recommendation)
Hybrid: a recognisable character voice per owl, but not cartoon-squeaky for adults.
- Main 5: warm, clear "animated-film" voices with personality (playful but readable); Vabes = confident warm leader.
- Kids (Sofa, Pip, Patch): higher, more cartoonish.
- Babble mode: same voices pitched/formant-shifted (cheap, consistent identity).
- Kids audience band can switch to a softer/slower preset.

## Settings → Совы → Голос
- Our curated list (3 candidates per owl, audition button).
- **Custom: "Voice ID" field** — paste any ElevenLabs voice ID (owner's own or library voice): validate via the local server (voices endpoint), audition, save per owl. The key stays in the OS store; never shown.
- Reset to default; per-owl volume; mode toggles (human / babble).
- Changing a voice marks the owl's bank as "needs regeneration" → shows the character count/cost and regenerates only after confirmation.


## Owner follow-up 2026-11-01 — shared identity and Teacher context

This section supersedes conflicting earlier personality/voice statements above. Follow the current eight-hero registry, not the historical five-character edition. Names stay Latin in every display locale. Sofa is the twins' older sister. One personality, voice identity and line bank serve 2D/3D; no skin multiplier and no new agent workers.

The text/data packet is at docs/characters/BIBLE.md, VOLUME-2.md and REPORT.md; machine data at docs/characters/cast.json, data/voice/{lines.jsonl,owlish.json,scenes.json,events-map.json,voice-casting.json,teaching-playbooks.json,budget.json,generation-manifest.json} and data/tamagotchi/. There are 320 bilingual semantic lines (181 Vabes), 64 teacher lines, 8 greetings, 240 written babble concepts, 20 two-variant scenes and 12 teaching topics. This is not an audio or runtime readiness claim. Existing local greeting samples are a separate artifact, not final auditioned casting.

Two manner choices (calm-witty/comic-team) are independent from Teacher context, intensity, volume, language, audience and existing calm/balanced/active or on/quiet/off settings. Mentor context pauses decorative banter, points to a concrete issue, explains one next step and lets the learner try. Age/experience changes explanation depth, not truthfulness. Do not force Ada to work without sleep or make juniors incapable of useful work. Strong comedy remains possible without humiliating the learner.

Event mappings explicitly distinguish observed fields, missing validated adapters and proposed UI hooks. A REVIEW event is not GO; new commit is not tests passed; an iteration cap is not provider quota. Scene turn.hero owns the referenced line; suppress duplicate generic event announcements while a scene owns playback. Decorative props never command agents. Preserve the owner's critical-wake preferences and saved quiet settings.

Offline playback of known masters is free of new generation, but unknown text still needs chosen synthesis or text-only fallback. ElevenLabs is TTS, not the reasoning/knowledge model. No automatic cache-miss spending. No batch generation before text/casting/cost approval; generation-manifest currently forbids it. Next bounded implementation uses existing Cursor K after its current claim, with fake event sources and one shared audio queue; no server restart, publication or new workers authorized by this packet.


## Owner request — Vabes voice audition, 2026-11-01

Use the existing Cursor K lane. Produce a bounded audition for Vabes using the three Vabes line IDs in data/voice/voice-casting.json, in RU and EN (at most six generated master clips total). Confirm each text and voice identity, audition clarity, intelligibility, pleasant level, and an optional locally derived subtle owl-color variant. Same voice identity serves 2D and 3D. Check whether an existing authorized ElevenLabs connection and included allowance are available without exposing credentials; the owner explicitly requested this small audition, not mass generation or a new paid subscription. If usage would incur an additional charge beyond the existing allowance, preserve the estimate and defer the financial decision. If the connection is unavailable, report the exact blocker and prepare a playable local sample only if a suitable existing local voice is available; label its source honestly, do not call it ElevenLabs. Check the existing system preview/playback for RU/EN, current volume, stop/replay and offline file availability using non-destructive bounded checks. Save audio and a short report of exact text, duration, voice source, cost/usage when known, results and limitations; do not mark files as generated until verified. Preserve all existing STOP/HOLD files, caps, user data, paused Claude, live provider jobs and server; do not restart cycles, publish, or generate the remaining bank. This instruction is queued while K is stopped, and does not authorize removing its STOP. Record READY/evidence in the normal board when complete.
