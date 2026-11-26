# VOICE-1 review 3 (Lane-C)

Head `cursor/VOICE-1` `aa8217e12b1477d4a8704b15642a9b20406bc381`; base `1edbbd3c58e3c13dd2262ca319577e9cd488f671`. This is the short rework review after `VOICE-1-review-2.en.md`. The review worktree was clean at the named head before and after checks.

## Scope table

| Scope | File and lines | Result |
|---|---|---|
| 1. Voice barge-in, speech matching and one cancel | `app/lib/chats-voice-controller.mjs:3-52,262-303,390-424`; page ticket `app/index.html:24735-24747` | Partial. Speaking recognition uses interim results and the same recognition continues. The global late-reply suppression still races across turns; see blocker 1. |
| 2. Stop a wait without speaking the late answer | `app/lib/chats-voice-controller.mjs:236-249,281-288,437-452`; `app/index.html:24735-24747` | Partial. A stop suppresses one speech completion, but it does not bind that suppression to the stopped request. A later request can consume it; see blocker 1. |
| 3. Local recognizer partials and rate limit | `app/lib/chats-local-recognition.mjs:121-134,149-152`; `app/lib/chats-local-recognition.test.mjs:92-166` | Done. Partial delivery is gated by `interimResults` and a 250 ms interval; focused tests pass. |
| 4. Sphere touch, Space/Escape, and hint | `app/lib/chats-call-lobby.mjs:150-225`; `app/lib/chats-hub.mjs:578-595`; page wiring `app/index.html:24753-24776`; `app/lib/chats-call-lobby.test.mjs:130-215` | Done. The sphere touch and keyboard paths call `interrupt()` in speaking/thinking; the short bar tap is kept separate. Live voice acceptance remains owner-present. |
| 5. Voice/tap setting | `app/lib/owl-voice-settings-wire.mjs:20-37`; `app/index.html:24828,28946,29027`; `app/lib/chats-voice-barge-setting.test.mjs:6-28` | Partial. The page has the setting and persistence handler, but the test changes a Map directly and never dispatches the real checkbox change handler or verifies the controller after a real re-render; see blocker 2. |
| 6. Move and restore the lobby | `app/lib/chats-call-lobby.mjs:52-117,126-225`; CSS `app/index.html:1611-1614`; `app/lib/chats-call-lobby.test.mjs:31-119` | Partial. Clamping and tap are checked, but the purported drag test only sends pointerdown/up one pixel apart. It never sends pointermove or asserts stored drag fractions; see blocker 3. |
| 7. Generated hub, inline page wiring/style, parity | `tools/build-chats-hub.mjs:43-75`; `app/index.html:1611-1614,21367-21512,24735-24776`; `app/lib/chats-hub-embed-parity.test.mjs:37`; `app/lib/chats-browser-embed-parity.test.mjs:12` | Done. Both embed parity tests and the inline-script parser pass. |

## Test results

- Focused controller, local recognition, call lobby, settings, voice integration, both embed parity tests and `index-main-script-parse`: 55/55 pass.
- Full app suite on Node 24 at this head: 1622 tests, 1618 pass, 0 fail, 4 skip. The base control list `probe-app-2200-fail.txt` is empty; 0 net-new failing names.
- Range-diff `1edbbd3..ea3a734` against `1edbbd3..aa8217e`: the five earlier commits are unchanged (`=`); `aa8217e` is the added rework commit.
- Required mutations, each restored immediately: removing the spoken-text guard failed 5 controller tests, ending recognition in the barge-cancel path failed 9 controller tests, and accepting a one-word utterance failed the helper test. Worktree status is clean.

## Blockers

1. **Thinking-stop suppression is global and can suppress the next request or speak the stopped request late.** `armRecognition()` sets `suppressNextSpeak = true` for a stop word at `app/lib/chats-voice-controller.mjs:281-288`, then returns to listening without changing the request generation. Any later completion consumes the single flag at `:244-248`; the page ticket at `app/index.html:24740-24747` also remains valid for a new request with that same generation. Reproduction in `.worktrees/_review-C/.tmp/audit/voice-1-thinking-stop-race-aa8217.txt`: after `stop`, resolve the second request first and it is not spoken; resolve the first request next and the stopped reply is spoken. Tie cancellation to the stopped request/ticket (or advance its generation) so it cannot affect a newer request. Acceptance: defer reply A, say stop, submit B, resolve B before A; B is spoken, A remains text-only when it later resolves.

2. **The settings persistence acceptance from review 2 is not covered by a behavior test.** `chats-voice-barge-setting.test.mjs` directly calls `lsSet()` on a Map and renders markup; it does not exercise the document `change` handler at `app/index.html:29027`, persisted storage, and the controller's resulting `tap` mode together. Add an integration test through the actual checkbox change path. Acceptance: uncheck the control, observe `tb6.chats.call.barge.voice=0`, re-render it unchecked, and verify the active controller reports `tap`.

3. **The required drag-and-save behavior has no test.** `chats-call-lobby.test.mjs:39-86` is named “stores drag and tap”, but sends only pointerdown then pointerup one pixel apart; it tests the short tap. No test sends pointermove beyond five pixels or asserts the resulting position and stored fractions. Add that fixture interaction. Acceptance: pointerdown, move, pointerup updates placement and stores both bounded fractions; a subsequent layout restores the stored position.

## VERDICT

VERDICT: NO-GO at `aa8217e12b1477d4a8704b15642a9b20406bc381` — blockers 1-3 remain; all three required mutation checks were caught, and the full suite has 0 net-new failures.