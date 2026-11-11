# MAIN-CHATS-TTS-1110 — bounded main Chats speech

Status update 2026-11-10: Architect Plan explicitly released the shared voice fragments. Root applied the reviewed transforms to fresh source and rebuilt the Chats bundle, preserving the new passport integration. Read-only live GET7090 confirms the bridge is served and both direct browser-synthesis paths are gone. Local status confirms ElevenLabs configured, provider auto, reply speech enabled. No restart, live microphone, provider generation or device playback was performed. Backup: `.tmp/main-chats-tts-before-1794267441831/`.

## Diagnosis and resulting behavior

Main Chats injected `speechSynthesis` directly into the call controller and the message Listen button. Neither path honored the configured ElevenLabs provider. The existing `/api/owl` `tts` operation already returns authenticated, cached MP3; the JSON request helper cannot consume it.

The new client reads current voice settings, then posts sentence chunks to the existing endpoint. It preserves the selected RU/EN voice, model and speed, server quotas and cache. Browser synthesis runs only when `provider: browser` is explicitly selected. Auto/ElevenLabs failures never trigger browser fallback. Off/disabled replies remain silent.

One replaceable playback queue holds one clip at a time. Settings/fetch have a 35-second deadline; each playback has a 45-second deadline. Text is limited to 12,000 characters, 40 chunks of at most 420 characters, and each MP3 to 8 MiB. Oversized text is rejected rather than silently truncated. Abort, object URLs, audio handlers and timers are cleaned up. Cancellation also works when a fake/network adapter ignores AbortSignal.

Call stop, new call, chat switch, named-session switch, section leave and hidden page invalidate old playback. Typed replies cannot borrow a later call's speech ticket. Successful/silent playback resumes one microphone; errors end the call with a visible localized reason and leave its answer in chat. Mic mute during speech cannot reopen recognition early. The explicit Listen button uses the same queue and ends an active call before replaying a message.

## Files delivered

- `app/lib/chats-tts-client.mjs` and `.test.mjs`: provider settings, bounded binary fetch/playback, cancellation, safe errors.
- `app/lib/chats-voice-integration.mjs` and `.test.mjs`: settings reader, controller adapter, localized status and error text.
- `app/lib/chats-tts-index-integration.test.mjs`: actual candidate production request/UI glue with fake fetch, Audio and recognition.
- `app/lib/chats-tts-review.test.mjs`: independent review regressions and complete candidate bundle compilation.
- `tools/prepare-main-chats-tts-integration.mjs`: pure, exact-anchor, idempotent transformations. Importing does not write anything.

## Shared-owner application

Apply all four transforms to fresh file contents, after reviewing their output. Validate every transform before writing any shared file. Keep a dated local backup of those files under canonical `.tmp` first. No backend change is required.

| Transform export | Target owned by Architect Plan |
| --- | --- |
| `patchMainChatsTtsController` | `app/lib/chats-voice-controller.mjs` |
| `patchMainChatsTtsIndex` | `app/index.html` |
| `patchMainChatsTtsBundler` | `tools/build-chats-hub.mjs` |
| `patchMainChatsPlaybackTests` | `app/lib/chats-call-playback-index.test.mjs` |

Then run `node tools/build-chats-hub.mjs` to rebuild the generated Chats block. Do not hand-edit it. The controller patch retains wake behavior and adds safe TTS error forwarding, mute phase preservation, and a guard against an observer canceling the call synchronously during `speaking` notification. The index patch retains accepted CHATS-CALL-STALE-PLAYBACK-1110 and CHATS-CALL-SECTION-LEAVE-1110 guards, and additionally owns the active playback context after a reply ticket has been consumed.

The legacy ticket test fixture gets a minimal immediate fake bridge. The new integration tests cover the actual audio bridge and actual production glue; this fixture adjustment is not evidence of audio correctness by itself.

## Validation

`node --test app/lib/chats-tts-client.test.mjs app/lib/chats-voice-integration.test.mjs app/lib/chats-tts-index-integration.test.mjs app/lib/chats-tts-review.test.mjs app/lib/chats-voice-controller.test.mjs app/lib/chats-call-playback-index.test.mjs`

Result before shared application: **66/66 passed**. Candidate complete bundle compiles all 6 inline scripts. Existing 8 ticket tests additionally passed against transformed candidate index/controller/fixture in memory. All tests use fake audio, recognition and provider responses; there were no paid calls or microphone/device playback.

Independent review found a synchronous cancellation race introduced by notifying `speaking` before calling the adapter. It was reproduced RED and fixed with an active/utterance/generation guard; review now passes. Review also verified that an old browser-selected utterance's cleanup cannot cancel its replacement.

## Integration and remaining acceptance

1. Shared transforms and bundle are applied. Passport hydration introduced asynchronous awaits ahead of request submission; the call identity is now captured before hydration so an earlier typed message cannot acquire a new call's playback rights. Legacy fixtures now include the passport boundary, and the new regression passes.
2. Read-only served HTML has been verified. Verify in the application that status and quota/auth errors remain readable, and Listen/stop/chat switch behave correctly with current settings. Device playback has not been claimed as accepted.
3. A real owner-driven voice call with current ElevenLabs credentials and microphone is a separate acceptance step. No extra voices or API subscriptions were created by this change.

The main Chats client currently uses default playback volume 0.8 because the existing voice settings have no shared volume field. A supplied `voice.volume` or integration `getVolume()` honors 0–1, including zero. Hero greeting/city volume settings are independent and intentionally unchanged. No new volume control is claimed in this slice.

Hero greeting audio, the nine voices and the robots/aliens/monsters references are outside this main Chats slice and remain untouched.
