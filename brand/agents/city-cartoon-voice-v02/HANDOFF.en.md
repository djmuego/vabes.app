# City cartoon voice v02 asset release

Asset scope is released at `brand/agents/city-cartoon-voice-v02/`. The release contains 36 candidate delivery MP3s under `ru/<heroId>/<lineId>.mp3`, 36 original ElevenLabs responses, `manifest.json`, `qa.json`, the initial three-voice audition and a nine-voice same-line audition. Subjective acceptance and city runtime integration are pending.

The catalog preserves canonical hero names, stable identity IDs and the nine expressive v3 greeting voice IDs. It records the exact audible target text, the separate performance prompt, per-hero coloration, provider settings, raw and delivery hashes, duration and levels. Each phrase was generated independently. FFmpeg and libsndfile verified the audio. The three sample files are byte-identical to their entries in the delivery bank. Two excessive quiet tails were trimmed from their unchanged source recordings.

## Integration

- Use the exact catalog pair `heroId` and `lineId`. Each file contains one phrase. In the existing `CityHumanVoiceAsset` shape, register it with a unique map key (for example `clip.id`) and one segment `[clip.text, 0, clip.durationSeconds]`. The existing city loader looks up decoded audio by hero and normalized text.
- Bind `start` to an actual accepted start and `answer_needed` to an actual unresolved owner question. Bind `working` (В работе.) to `projectWork` only when the speaking hero is assigned to an executor whose iteration is confirmed active. Keep `investigate` audition-only until a real investigation producer is available. Keep visible captions on missing audio. Use the existing city audio arbitration, volume and mute controls.
- Retire the old city announcer asset route in the owning runtime change. Keep the separate 30-phrase system narrator bank and dynamic chat answers independent. A missing clip yields silence on the hero channel. The release does not rely on provider requests or browser speech at playback time.

