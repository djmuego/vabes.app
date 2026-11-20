# VOICE-1 — review 2 (Lane-C)

Head `ea3a73476dc4e0fcc1f422046b13a5b7e037eb9c` (`cursor/VOICE-1`), base `1edbbd3c58e3c13dd2262ca319577e9cd488f671`. Checked out in `.worktrees/_review-C`; `git rev-parse HEAD` matched the READY head. Task: `prompts/VOICE-1-barge-in.en.md`.

## Scope table (ruling 18)

| Scope item | Where | Result |
|---|---|---|
| 1. Voice barge-in, echo guard, stop words, one cancel, same recognition | `app/lib/chats-voice-controller.mjs:39-52, 251-300, 379-413` | **BLOCKER 1.** Normal speech starts its recognition before state becomes `speaking`, so the new recognition has `interimResults=false`. The fake probe on this head observed `speaking mode: speaking; recognition.interimResults: false`. The controller tests manually fire interim events without checking this property. **BLOCKER 4.** The controller-level echo test does not assert the speech was left alone. |
| 2. Stop a pending answer while thinking | `app/lib/chats-voice-controller.mjs:205-235, 270-278, 427-439`; `app/index.html:24725-24736, 26328` | **BLOCKER 2.** The controller flags its own next returned string, but the page separately speaks the pending result through its still-current `CHATS_VOICE_TURN`; that call bypasses the flag. **BLOCKER 3.** A tap interrupt increments the generation before the old promise returns, leaving `suppressNextSpeak` set for the next request. |
| 3. Partial worker recognition, capped at four per second | `app/lib/chats-local-recognition.mjs:116-139`; `app/lib/chats-local-recognition.test.mjs:92-135` | The implementation applies a 250 ms interval. **BLOCKER 6.** The test advances its fake clock by 300 ms each time and would pass if the throttle were removed. |
| 4. Touch, keyboard, and hint | `app/lib/chats-call-lobby.mjs:126-223`; `app/lib/chats-hub.mjs:572-595` | Pointer drag, double-click reset, Space handling, and RU/EN hint are present. **BLOCKER 5.** Escape is not tested. A tap on any non-button part of the bar also interrupts, although the task specifies tapping the sphere (see FIX). |
| 5. Voice setting | `app/lib/owl-voice-settings-wire.mjs:6-36`; `app/index.html:24816, 28934, 29015` | The default, saved value, and mode getter are wired. **BLOCKER 7.** No test runs the settings change event through storage and back to the controller mode. |
| 6. Widget position and restoration | `app/lib/chats-call-lobby.mjs:47-123, 150-208`; `app/lib/chats-call-lobby.test.mjs:88-95` | Drag persistence and reset code are present. **BLOCKER 5.** The restore test only checks `x <= 1`; with its 500 px area and 100 px lobby, the required maximum is `0.8`, so an off-screen right edge would pass. |
| 7. Generated block and parity | `tools/build-chats-hub.mjs:36-75`; generated `VABES_CHATS_HUB` in `app/index.html` | Source exports and generated block match. Both embed parity tests and the main-script parser pass. |

## Tests at the head

- Targeted controller, lobby, recognition, settings, call integration, and parity files: 72 pass, 0 fail.
- Both embed parity checks and `index-main-script-parse`: 3 pass, 0 fail.
- Whole app suite in the review worktree on Node 24, machine slot: 1617 tests, 1613 pass, 0 fail, 4 skip. The base control list `probe-app-2200-fail.txt` is empty; 0 net-new failure names.
- All mutation edits were restored; the review worktree is clean. Owner-present live smoke remains deferred until the owner applies a candidate.

## Required mutation checks

| Mutation in the review worktree | Result |
|---|---|
| Remove the spoken-text membership guard | Caught by the helper test only. The controller-level test `voice barge ignores a substring of the spoken reply at controller level` remained green because it does not assert the synthesis cancel count or state. |
| End recognition during the cancel path | Caught; 8 controller tests failed. |
| Treat any one-word phrase as owner speech | Caught by the helper test only. |

## Blockers

1. **Speaking recognition is armed without interim results.** `speak()` calls `armRecognition()` while state is still `thinking`; `armRecognition()` computes `bargeListen` from the old state and `thinkingStop` defaults to false. It then changes the state to `speaking`. A real recognition instance therefore does not deliver the interim events needed for voice interruption. Fix the transition/order or pass an explicit speaking-barge mode before starting recognition. Acceptance check: after a normal answer enters `speaking`, its active recognition has `interimResults === true`; an interim owner phrase cancels speech once and the final from that same recognition reaches `onTranscript`.

2. **A late answer can still be spoken after stop or tap.** The thinking stop handler and `interrupt()` do not invalidate the page's active call-turn ticket. The normal page submission captures `voiceTurn`, then calls `speakChatsVoiceTurn(voiceTurn, replyText)` at `app/index.html:26328`; that function calls `controller.speak()` at `:24732-24736` without checking the controller's suppression state. A late response can therefore start speaking after the owner stopped the wait, while still correctly appearing in chat. Fix the page/controller boundary so a stop or tap invalidates only that pending speech ticket while preserving the transcript update. Acceptance check: defer a response, stop/tap while thinking, then resolve it; the response appears in chat and no speech starts.

3. **Tap interruption leaves suppression armed for the next request.** `interrupt()` increments `generation` and then sets the global `suppressNextSpeak` (`:431-434`). The old promise exits on the generation check at `:231` before clearing the flag; the next request's returned answer is consequently suppressed. A fake-controller probe on this head produced `after thinking tap then new answer: listening; spoken: 0`. Tie suppression to the specific interrupted request or clear it when invalidating that request. Acceptance check: interrupt a deferred first request, submit a second request, and verify the second answer is spoken while the first is not.

4. **The controller-level echo and stop-word checks are not demonstrated.** The controller-level substring test at `app/lib/chats-voice-controller.test.mjs:322` only checks `heard.length`; the no-spoken-text mutation above leaves it passing. The case/punctuation variant and “stop word inside the spoken text” are still helper-only checks, not controller checks. Add controller tests that assert state remains `speaking` and synthesis cancel count is unchanged for those interim results. Acceptance check: the no-spoken-text mutation makes those controller tests fail, while a non-echo owner phrase still cancels once.

5. **Two required call-lobby edge checks remain incomplete.** The keyboard test at `app/lib/chats-call-lobby.test.mjs:130` covers Space only; the restore test at `:88-95` does not assert the right-edge maximum (`0.8` in its fixture). Add an Escape test and assert both restored fractions are within the measured lobby bounds. Acceptance check: Escape interrupts while speaking; a stored position beyond the right/bottom edge restores with the entire lobby inside the area.

6. **The partial-rate test does not exercise the rate limit.** Its fake clock advances by 300 ms per result, so removing the 250 ms guard would not change the expected `[false, true]` results. Add partial events inside a 250 ms interval and assert they are dropped, then verify a later event is delivered; include `interimResults=false` to prove partials are omitted. Acceptance check: removing the throttle causes the test to fail and no run emits more than four partial events per second.

7. **The setting's persistence path has no behavior test.** The page test only searches the HTML for `settingChatsCallBargeVoice`, and the settings-module test only checks the generated checkbox markup. Add an integration test that changes the checkbox, verifies `tb6.chats.call.barge.voice` becomes `0`, re-renders it unchecked, and verifies the controller getter returns `tap`. Acceptance check: this test fails if the change handler or getter stops reading the saved setting.

## Fix

- `bindCallLobbyInteractions()` treats a tap on the draggable bar like a tap on the sphere (`app/lib/chats-call-lobby.mjs:184-200`). Keep bar dragging, but only treat a short sphere gesture as an interrupt. Acceptance check: a short bar tap leaves speech running; a short sphere tap interrupts.

## VERDICT

VERDICT: NO-GO at `ea3a73476dc4e0fcc1f422046b13a5b7e037eb9c` — blockers 1-7 remain; see this review.