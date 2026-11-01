# Owl life & sound pack — bounded tasks for the loops (owner request 2026-11-01 ~10:00)

Owner (verbatim intent): the owl on the dashboard Home is too loud and talks too much; when it flies it leaves a copy of itself at the widget spot and the flight is not smooth. Notification sounds are low quality — recreate the same sounds ourselves at the best quality, via the connected ElevenLabs subscription. Make the owl alive like a tamagotchi: when it walks, rare non-irritating micro-sounds and an occasional tiny word; a barely audible wing flap in flight. Codex (design chat) is working on owl manners in parallel — coordinate, do not overwrite each other. Put this into the loops; owner is asleep.

## Global rule (owner, 01.11 — applies to every lane and every manual session)
**Stop all work when the remaining provider quota is below 3 %.** No reply needed, just stop (create your lane STOP with reason `owner-quota-3pct`). The existing 10 % reserve for automated jobs stays — it is stricter and still wins for automation. Unknown quota is unknown; never infer it from iteration counts.

## File ownership / coordination
`widget/vabes-owl.js`, `app/owl-dashboard.js`, `app/owl-chat.js`, `app/index.html` are owned by the chief architect / Codex design chat, and Codex is changing owl manners right now. Before editing any of them: CLAIM on BOARD with the exact file list, check BOARD for an active claim on the same file (if present → BLOCKED, wait), keep diffs small, one task per branch. New code preferably in new modules (`app/lib/owl-voice-policy.mjs`, `app/lib/owl-sfx.mjs`, `app/assets/owl-sfx/**`) wired through a minimal call site.

## OWL-1 (P0, S) — speech brevity
- One spoken utterance max ~3 s (RU ≈ 40–45 characters; longer text is shown in the bubble, not voiced). Optional single repeat not earlier than 3 s later; never a third time for the same event.
- Spoken event dedupe window 10 min per event id; at most 3 spoken lines per 5 min overall; never speak while the owner is speaking/recording.
- Default voice volume −40 % from current; respect existing mute / quiet hours / reduced-sound settings.
- Pure policy module `app/lib/owl-voice-policy.mjs` + tests (length cap, repeat timing, dedupe, rate limit). Wire at the single speak/announce call site.
- PASS: unit tests; manual: an event announces once ≤3 s, at most one repeat ≥3 s later.

## OWL-2 (P0, M) — flight without a ghost copy, smoother flight
- Bug: during the Home↔widget/menu flight a static copy stays at the widget spot. Exactly one owl must be visible at any time: hide the origin instance (visibility, not removal) at take-off, show at landing.
- Smoothness: one rAF loop, cubic Bézier path with ease-in-out, duration 900–1400 ms by distance, wing flap synced to speed, slight bank on turns, no layout reads inside the frame loop, GPU transforms only. Respect reduced-motion (teleport with fade).
- PASS: browser test asserts a single visible owl node during flight frames; recorded frame times p95 < 20 ms on the owner machine; no ghost after 20 flights.

## OWL-3 (P1, M) — sound pack via ElevenLabs Sound Effects (MONEY approved by owner: use the existing subscription)
- Generate high-quality replacements for the current notification set (event, attention/question, success, warning/error) plus owl life sounds: soft hoot ×3, curious chirp ×2, feather ruffle ×2, tiny footsteps ×2, quiet wing-flap whoosh ×3, sleepy yawn ×1, tiny vocal "hm?" ×2. Each ≤1.2 s (notifications ≤0.8 s), warm, organic, non-alarming, no music.
- Through the local app server only: add an op (e.g. `owl-brain` op `sfx`, POST https://api.elevenlabs.io/v1/sound-generation) that uses the already stored key via the existing key loader. **Never read, print, copy or log the key.** Agents must not open `%LOCALAPPDATA%\Vabes\secrets`.
- Budget: ≤ 40 generations total, `prompt_influence` ~0.5, `duration_seconds` set explicitly. Save to `app/assets/owl-sfx/<name>-v1.mp3` (+ source prompt JSON). Post-process: trim silence, normalize all to the same loudness, 20 ms fades.
- The key needs the **Sound Effects** permission in ElevenLabs (owner enables it; if the API answers 401/403 → BLOCKED ACCESS with that exact text, do not retry).
- Owner auditions in the existing audio gallery; nothing replaces current sounds until owner picks.
- PASS: files present, loudness within ±1 LU, gallery shows old vs new side by side.

## OWL-4 (P1, S) — tamagotchi life sounds
- While walking/idling: rare micro-sound (≥45 s apart, random 45–120 s), volume 15–25 % of notification volume; tiny vocal at most once per 10 min; wing whoosh only during flight, very quiet.
- Global caps: ≤ 6 life sounds per 10 min; silence during quiet hours, when muted, when the tab is hidden, during owner voice, and during notifications.
- Settings: one toggle «Звуки жизни совы» (default on, quiet) next to existing sound settings.
- PASS: policy tests for caps/quiet hours; manual 10-minute listen without irritation (owner test list).

## OWL-5 (P2, S) — owner test list (morning)
Add steps to «Тест-лист владельца»: exact actions + expected result for OWL-1…4.

## Routing
Codex lane: review this spec, then reviews of implementations. Cursor (Composer) / implementer lane: OWL-1 → OWL-2 → OWL-3 → OWL-4. Hermes lane (when started): none. Keep iterations small; respect daily caps; stop at 3 %.


## Owner refinement — 2026-11-01: prevent startling audio (supersedes conflicting defaults above)
Priority: P0 audio policy; coordinate with W91 and existing claims before changing shared files. The owner explicitly clarified that “stopped” described the displayed state, not a command to stop the loops. Continue authorized work.

The owner is repeatedly startled and irritated by the owl audio and by the frequently repeated Luna call sign. Investigate the actual triggering source before choosing a fix; do not rename the Luna project/model or any of the four owls. Names for all four electronic characters are deferred to the owner's next naming session.

Acceptance criteria:
- Routine events use a visual notice by default; no automatic repeated call sign or spoken prefix “Луна”. No unsolicited periodic speech. Speech retries/repeats default to zero; the earlier optional repeat is disabled unless the owner later explicitly enables it.
- Preserve important information visually. Quiet/Off, night schedule, mute, recording and existing event dedupe always win. Never wake the owner unless their existing critical-wake preference explicitly allows it. Critical does not authorize a sudden loud sound.
- Make notification, attention, warning, life and lane/event cues consistently soft: quiet output, smooth attack/release, no abrupt peaks, alarm timbres or startling onset. Do not increase any existing user volume preference. Respect the existing gallery and playback controls.
- “Алекс” and “простите” are audition candidates only: short gentle optional address, not a committed default, not a phrase to repeat on every event. Prepare candidate prompts through the authorized ElevenLabs route; no voice cloning, key access or additional billing. Existing subscription and total generation budget remain unchanged. Candidate playback is explicit owner audition only, never automatic during QA.
- The owner plans to trim their own sounds tomorrow and provide a folder later. Support using those supplied local audio files through the existing selection/import flow; do not invent a folder, scan personal folders, overwrite originals or block the current policy fix waiting for uploads.
- Focused tests cover zero repeated spoken prefix for repeated events, visual fallback, quiet/mute/recording suppression, and preserved volume preferences. No live sound playback during automated tests.

Delivery: first ship the bounded source policy correction on an isolated branch, then prepare gentle audio candidates. Record review evidence on BOARD; no deploy or board restart. ElevenLabs unavailability blocks generation only, not the independent silence/repetition fix. Questions go to architect C; owner-only decisions are deferred while another map item proceeds.
