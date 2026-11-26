# VOICE-1 — review 1 (Lane-S)

Head `8c94b144729d5a38ae3d0a5244b689a743c27e40` (`cursor/VOICE-1`), base `1edbbd3c58e3c13dd2262ca319577e9cd488f671` (AUD-09A, GO). Reviewer worktree `.worktrees/_review-B`, `git rev-parse HEAD` checked. Task: `prompts/VOICE-1-barge-in.en.md`. The head is a commit titled `WIP VOICE-1`, the one named in the READY line.

## Scope table (ruling 18)

| Scope item | Where | Result |
|---|---|---|
| 1 Listening while speaking, check against the spoken text, stop words, one cancel, same recognition goes on | `chats-voice-controller.mjs:41-52` (`isChatsOwnerBargeSpeech`), `:160-175`, `:253-289`, `:381-392` | OK in code. Probes: interim owner phrase → one cancel, state `listening`, the final of the same phrase reaches `onTranscript`; a second interim does not cancel again; a second `speak()` re-arms the cancel; `onend` after a barge re-arms. Weak spot: echo check is a substring test of the normalised phrase, so a recogniser mishearing of the spoken text counts as owner speech — owner-present item 2 decides |
| 2 Stopping a wait by stop word | `:221-228` | **Defect** — B1 (the stop word itself goes to the architect as a request) |
| 3 Partial events, rate limit | `chats-local-recognition.mjs:122-133` | OK: only with `interimResults`, 250 ms by an injectable clock, `final` unchanged; tested |
| 4 Touch / Space / Escape, hint | `chats-call-lobby.mjs:225-260`, controller `interrupt()` | **Defect** — B2 (touch in `thinking` leaves the call deaf). Hint text correct (RU and EN). A tap on the bar also interrupts (spec says the sphere): noted |
| 5 Switch «Перебивать голосом» | `owl-voice-settings-wire.mjs`, `index.html:24811`, `:29016-29017` | **Defect** — B3 (never saved, never shown) |
| 6 Draggable widget, fractions in `localStorage`, clamp, double click, reduced motion | `chats-call-lobby.mjs:47-253`; key `tb6.chats.call.lobby.pos` (the page prefix of `ls()`, consistent) | Code reads right (pointer capture, 5 px tap threshold, clamp, resize). Tests cover clamp and drag+tap only: double click and keyboard are untested — B4 |
| 7 Generated block through the generator, parity | `tools/build-chats-hub.mjs`, both parity tests | OK: both parity tests and the page-parse test green in the suite |

## Tests at the head

- Whole app suite, `app\`, Node 24, machine slot: 1608 tests, 1604 pass, 0 fail, 4 skip → 0 net-new vs the control list (empty).
- Focused controller + integration + lobby + lobby-page: 31 pass.

## Mutations (reverted, worktree clean)

| Mutation (task file) | Result |
|---|---|
| M1 no check against the spoken text | caught (helper test only; no controller-level test with the spoken text — see B4) |
| M2 end the recognition on interruption (`endRecognition()` after `cancelSpeechOnce()`) | caught (3 fail) |
| M3 interrupt on any single word | caught (helper test) |

## Blockers

**B1. «Стоп» in `thinking` is sent to the architect as a new request.** Probe with a fake recogniser: `thinking`, the recogniser delivers an interim «стоп», then the final «стоп» (that is how a real recogniser behaves; the test uses a final only). The interim sets `suppressNextSpeak` and the state to `listening`; the final then takes the normal path (`:233-237`) and `deliverTranscript('стоп')` runs: `onTranscript` is called a second time with «стоп» (probe: `heard = ["длинный запрос","стоп"]`). Fix: after a thinking stop word, mark that recognition `captured` (or end it) and drop the rest of the phrase; add a test with interim then final. Also add the missing test «other speech in `thinking` changes nothing».

**B2. A tap on the sphere in `thinking` makes the call deaf.** `interrupt()` in `thinking` (`:424-431`) does `generation += 1` and calls `armRecognition(generation)`, but the thinking recogniser is still held in `recognition`, so `armRecognition` returns at once, while the old recogniser's `onresult` and `onend` both compare their epoch with the new `generation` and return. Probe: `thinking` → `interrupt()` → late reply → `onend` and 400 ms → any final from any recogniser: no new recogniser (`recs: 2`), `heard` stays `["один"]`. The owner touches the sphere, the call says «слушаю» and hears nothing until he ends the call. The same code leaves `suppressNextSpeak` true after the stale reply is dropped by the epoch test, so on a path that does recover, the next answer would be silent. Fix: in `interrupt()` for `thinking` end the recognition first (`endRecognition()`), clear `suppressNextSpeak` when the stale reply is dropped, then arm. Test: thinking → `interrupt()` → a new recognition exists → its final reaches `onTranscript` → the reply is spoken.

**B3. The switch «Перебивать голосом» does nothing.** (a) The click handler of the settings page (`index.html:29016`) starts with `const button=event.target.closest('[data-settings-action]'); if(!button)return;`; the checkbox has no `data-settings-action` and no ancestor with it, so the line that stores `chats.call.barge.voice` (`:29017`) is never reached. The value is never saved: voice barge-in cannot be turned off. (b) `buildVoiceSettingsDocument` is called at `:28929` without `voiceBargeEnabled`, so the box is always rendered checked. The page test only greps for the id. Fix: handle the checkbox in a `change` handler (the `change` listener at `:29010`) before any `data-settings-action` test, pass `voiceBargeEnabled: ls('chats.call.barge.voice','1')!=='0'` at `:28929`, and test it with a real settings render plus a simulated change that writes `'0'` and makes the controller's `bargeIn` return `'tap'`.

**B4. Required tests missing** (task, "Tests"): controller-level «a part of the spoken text, also in other case and punctuation, does nothing» and «stop word inside the spoken text does nothing» (only helper tests exist, and M1 is caught only by the helper test); `'off'` and `'tap'` behaviour beyond the one tap test; double click resets the position; Space/Escape on the sphere call `interrupt()`; a stored position outside the area is clamped on restore through `refreshCallLobbyLayout`.

## Remaining defects (all, for one rework)

1. B1, 2. B2, 3. B3, 4. B4.
5. `speak()` sets `recognition.interimResults = true` on a recogniser that is already running (`:386`). A browser reads the flag when the recogniser starts, so for a recogniser started in `listening` (for example the wake-word path, or after `continueAfterTranscript`) the barge by voice may never see interim results. Safer: when a recogniser without interim results exists, end it and arm a new one in barge mode. Owner-present item 1 would show it.
6. A tap on the bar (not only the sphere) calls `interrupt()` (`bindCallLobbyInteractions`, `onPointerUp`); the task says the sphere. Harmless, align with the task or note it.
7. The earlier idle hint «Голос идёт здесь; текст можно писать в поле ниже — диалог один.» is replaced for every state by the barge hint; acceptable, noted.

## VERDICT

VERDICT: NO-GO at `8c94b144729d5a38ae3d0a5244b689a743c27e40` — B1 «стоп» in `thinking` is sent to the architect; B2 a tap in `thinking` leaves the call deaf; B3 the switch never saves nor shows its value; B4 required tests missing.
