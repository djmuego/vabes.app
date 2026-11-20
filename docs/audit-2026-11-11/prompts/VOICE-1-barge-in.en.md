# VOICE-1 — the owner can interrupt the architect in a call, and move the call widget (wish W207)

Priority: P0 (the owner, 2026-11-19: "обязательно, чтобы я её мог перебить") · Global rules: `00-README.en.md`, `..\lanes\LANES-RUN.en.md`

## What the owner sees

He calls the architect from the chat (the handset in the chat header). While the architect speaks he cannot interrupt: he has to wait for the end of the answer, then speak. In his other product, Luna, he just starts talking and the assistant stops. The call widget (the sphere with the bar under it) sits in one fixed place over the chat; he wants to take it and move it.

## Cause (code of the live folder, checked on 2026-11-19)

1. `app/lib/chats-voice-controller.mjs` is a half-duplex turn machine. `speak()` ends the recognition (`:252-253`) and arms it again only in the `onend` of the utterance (`:261-265`). Nothing listens while the state is `speaking`.
2. `interrupt()` exists (`:282-290`: cancel the speech, listen), but nothing calls it: the page has no call of `.interrupt(` (the wiring is `getChatsVoiceController()` in the inline script after `VABES_CHATS_HUB_END`).
3. In the state `thinking` (the architect's turn, 10–20 seconds and more) nothing can be stopped either.
4. The recogniser `app/lib/chats-local-recognition.mjs` reads only `final` events (`:121-126`); the worker `app/voice-local-stt/worker.py` already emits `partial` events (`:80-81`). The microphone is opened with `echoCancellation`, `noiseSuppression` and `autoGainControl`.
5. The widget is `.chats-call-lobby`: markup in `renderChatsCallLobbyHTML` (chats hub block), style in `<style id="vabes-chats-owner-ux-1109">` — `position:absolute; left:50%; bottom:92px`. No drag code.

## Goal

In a call the owner starts talking, or touches the sphere, and the architect stops at once and listens; his phrase is not cut. He can stop a long wait with a word. He can drag the widget anywhere in the chat area and it stays there.

## Scope

1. **Listening while speaking.** In `chats-voice-controller.mjs` a new option `bargeIn`: `'voice'` (default), `'tap'` or `'off'`. With `'voice'`, `speak()` keeps one recognition armed in barge mode (`interimResults = true`) instead of ending it. The speech is interrupted when an interim or final result holds **owner speech**: at least two words or eight characters that, after normalising (lower case, letters and digits only, `ё` → `е`), are **not** a part of the text now being spoken — or one of the stop words at its start (`стоп`, `подожди`, `хватит`, `тихо`, `stop`, `wait`), under the same "not a part of the spoken text" condition. On interruption: `synthesis.cancel()` once, the state becomes `listening`, and **the same recognition goes on**, so that the final result of this very phrase is the next request. With `'off'` the controller behaves exactly as today.
2. **Stopping a wait.** In the state `thinking` the recognition is armed in the same mode, and only the stop words act (`стоп`, `отмена`, `подожди`, `stop`, `cancel`): the pending answer will not be spoken when it arrives (it still appears in the chat), the state becomes `listening`. Any other speech in `thinking` is ignored.
3. **Partial results from the local recogniser.** `chats-local-recognition.mjs` delivers the worker's `partial` events as non-final results when `interimResults` is true, at most four per second; `final` as today. The native fallback passes `interimResults` through (it already does).
4. **Touch.** A click or tap on the sphere, and the keys Space and Escape while the call widget has the focus, call `interrupt()` in the state `speaking`, and stop the wait in `thinking`. The hint line of the widget says: «Можно перебить: начни говорить или коснись сферы» / "You can interrupt: start talking or touch the sphere".
5. **A switch.** Settings → voice: «Перебивать голосом» (on by default). Off means `'tap'`. The value lives where the other voice settings of the page live.
6. **The widget moves.** The widget is dragged by the sphere or the bar (never by its buttons), with pointer events, inside the chat area; the position is kept as two fractions of that area in `localStorage` (`chats.call.lobby.pos`), restored on the next call and after a reload, clamped when the window changes; a double click on the sphere puts it back. A drag shorter than five pixels counts as a touch (item 4). `prefers-reduced-motion` is respected: no animation of the move.
7. The chats hub block through `tools/build-chats-hub.mjs`, both parity tests green; the inline script and the style by exact replacement; no one-off patch script on the branch.

## Out of scope

Any change of how a turn reaches the architect or how long it takes (`VOICE-FAST-1`); answers by the board itself (`OWNER-CMD-1`); the voice provider (ElevenLabs stays); the wake word; the home sphere; Gemini Live.

## Base, branch, mode

IMPLEMENT, Lane-K. Branch `cursor/VOICE-1`, **stack** on `cursor/AUD-09A` `1edbbd3c58e3c13dd2262ca319577e9cd488f671` — it holds the newest GO for the chats hub block. No real microphone, speech or network in any test.

## Tests

- Controller, with fake recognition and synthesis: an interim result with owner speech during `speaking` cancels the synthesis exactly once, the state is `listening`, and the final result of the same recognition is passed to `onTranscript`; an interim result that is a part of the spoken text (also with other letter case and punctuation) does nothing; a stop word inside the spoken text does nothing; a stop word alone interrupts; one short word that is not a stop word does nothing.
- `thinking`: a stop word makes the late answer silent and leaves it in the chat; other speech changes nothing.
- `bargeIn: 'off'` — every existing test of the controller passes unchanged; `'tap'` — voice does not interrupt, `interrupt()` does.
- Recogniser: `partial` events become non-final results only with `interimResults`, rate-limited with a fake clock.
- Page: touch on the sphere while speaking calls `interrupt()`; a drag moves the widget and stores the fractions; a stored position outside the area is clamped; double click resets.
- Mutations that must fail a test: no check against the spoken text; ending the recognition on interruption; interrupting on any single word.
- Both parity tests, `app/lib/index-main-script-parse.test.mjs`, the whole suite inside `app\`, 0 net-new.

## Acceptance (PASS), owner-present after apply

1. Call the architect and ask for a long answer. While it speaks, say «Подожди, а что с циклом восемь?» — the voice stops within half a second and the answer is to the new phrase, whole.
2. With loudspeakers, no headphones: a thirty-second answer is not interrupted by its own sound.
3. Touch the sphere while it speaks — it stops and listens.
4. Ask something, and while the widget says «Думаю» say «Стоп» — no voice answer comes; the text answer is in the chat.
5. Drag the widget to a corner, reload the page, call again — it is in that corner.

## Stop conditions

The recognition cannot stay open while the page plays speech in the owner's browser (the recogniser ends by itself or returns nothing): report what happens, keep items 4–7, and deliver item 1 as `'tap'` only.
