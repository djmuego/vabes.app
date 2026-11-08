# Voice identity and local TTS pilot

Owner direction, 2026-11-03. Preserve a distinct, pleasant, reusable voice per hero while reducing repeated paid synthesis. This is an isolated pilot and content plan; it does not authorize a paid generation batch, account-plan change, live server restart or implicit voice clone. Read `docs/characters/REPORT.md`, `data/voice/budget.json`, `data/voice/generation-manifest.json`, the eight character cards, and [the operating model](13-eight-agent-operating-model.en.md).

## Existing state and roster migration

The current written bank has 320 semantic lines and 640 planned RU/EN human clips, about 23,940 characters in the first text draft. Its manifest reports zero newly generated audio files and spending approval disabled. It was authored for an earlier eight-person set including Sofa and omitting Adam. The owner now selected Vabes, Ada, Ori, Evi, Bik, Adam, Pip and Patch as the baseline Galaxy cast. Rebalance text, casting and budgets before any batch; preserve Sofa's historical material and stable identity. Never treat this old budget as a quote for the new set.

## Two distinct audio paths

1. Fixed scene, interface and fictional lines: generate or record a complete short utterance once, audition, store a master and compressed runtime file, and reuse across all skins and future plays. An absent clip falls back to readable caption/quiet gesture. Do not synthesize individual words and splice them into arbitrary sentences.
2. Open-ended owner conversation: use a live speech path for genuinely new text. Context-scoped exact answer/audio cache can prevent duplicate work, but must respect project, version, language, voice profile and validity; a similar-looking question is not automatically safe to replay.

The source-of-truth manifest for a voice profile includes hero ID, ownership/consent of the reference recording, lossless source master and backup, source hash, generator/provider/model and pinned version/checkpoint, language, settings, pronunciation dictionary, processing chain, output format, seed if supported, control lines with accepted examples, and version/acceptance status. Store accepted audio separately from the generator account. A stable profile improves repeatability but cannot guarantee byte-identical future synthesis. Never silently re-render an accepted library after a model upgrade. ElevenLabs states that cloud voice clones cannot be exported as models; retain lawful source recordings and generated output. See its [voice-cloning documentation](https://elevenlabs.io/docs/eleven-creative/voices/voice-cloning).

## Chosen experiment and fallback

Use [Resemble AI Chatterbox](https://github.com/resemble-ai/chatterbox) for an isolated local RU/EN sample. Its official project offers multilingual V3 and reference-audio speaker conditioning; verify the exact checkpoint/dependency licenses before shipping. The official install uses Python and pinned dependencies, and development/testing was stated for Python 3.11 on Debian. The owner's machine currently exposes Windows Python 3.12 and a GTX 1070 with 8 GiB VRAM. Therefore installation, memory use, voice consistency and especially live-call latency are **unverified**; begin with offline batch synthesis in a dedicated environment, not a live map dependency. Do not download weights or run heavy inference in the active project/cycles. If the local engine fails quality or load checks, keep the already planned pre-rendered bank and a replaceable live TTS adapter. Do not build a proprietary voice plugin merely to wrap the first experiment.

ElevenLabs can supply accepted masters for the initial pack if the current account budget permits. Its published pricing says text-to-speech varies by model/path, around 1 credit per character and discounted 0.5–1 for some Flash/Turbo API generations. The old 23,940-character draft corresponds to roughly 12,000–24,000 credits before retakes, but the new roster and actual subscription use need recalculation. Commercial output rights require the appropriate paid plan; do not clone an unlicensed person's voice. See [pricing](https://elevenlabs.io/pricing), [TTS documentation](https://elevenlabs.io/docs/overview/capabilities/text-to-speech), and [cache guidance](https://elevenlabs.io/blog/text-to-speech-api-integration).

Avoid selecting current Piper as the primary clone path: it is primarily a fast offline TTS with ready voices, and its actively maintained branch is GPL-licensed while individual voice models can have separate terms. It can be evaluated later as a local fallback if integration/licensing fit. See [Piper](https://github.com/OHF-Voice/piper1-gpl) and its [voice-model notes](https://github.com/OHF-Voice/piper1-gpl/blob/main/docs/VOICES.md).

## Eight pleasant voice directions

These are audition cues, not approved voice IDs. Keep ordinary dialogue natural and intelligible, with only a mild cartoon color; reserve exaggerated texture for rare quiet fictional interjections.

| Hero | Timbre and pacing |
|---|---|
| Vabes | Warm adult mid-low, confident concise conclusion, slight theatrical pause, self-aware wit |
| Ada | Clear adult feminine mid, agile precise articulation, quick example, dry smile |
| Ori | Light adult mid, rhythmic ordering, friendly ceremonial pause |
| Evi | Composed feminine lower-mid, soft onset, exact question, restrained warmth |
| Bik | Rounded masculine low-mid, relaxed engineer timing and deadpan smile; no caricature of incompetence |
| Adam | Warm youthful masculine mid, steady older-brother confidence, gentle joke pause |
| Pip | Light youthful but non-shrill, curious quick questions and soft laughter |
| Patch | Youthful medium-light, thoughtful and slower than Pip, short pause before conclusion |

Distinguish twins mainly by rhythm, not extreme pitch shift. Test three or four lines per voice in RU and EN, on headphones and a phone speaker at low volume, including a five-minute alternating-voice session. Measure naturalness, intelligibility, speaker recognizability, consistency, turnaround and local memory/latency. Owner audition is required for creative acceptance. Captions remain available when muted.

## Pilot completion criteria

- New eight-hero text/casting manifest and character counts are calculated without deleting Sofa material.
- A lawful reference/source and versioned voice profile exist for each tested hero; approved masters and checksums are backed up.
- One RU and one EN test line for at least two contrasting heroes can be regenerated from the pinned local profile; compare to accepted masters rather than claiming exact waveform reproduction.
- Fixed scene replay performs no TTS network call or credit spend; dynamic speech path has a visible source/cost/latency record and a quiet fallback.
- Local runtime stays within measured CPU/GPU/memory limits and does not degrade existing cycles. A failed local trial leaves the live app unchanged.

The next implementation unit is an isolated two-hero local TTS spike with no live integration. Expand to eight only after listening and performance review. Keep generation off unless the owner authorizes actual provider spending through a concrete batch preview and current plan balance.
