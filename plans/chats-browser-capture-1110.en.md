# Browser-tab capture in an active voice chat — implementation plan

Status: owner-approved first-stage direction, documentation only, 2026-11-10. Do not infer that capture, image transport or visual understanding already works. No runtime, cycles or provider calls are authorized by this plan alone.

## Outcome and boundaries

While the Vabes voice conversation remains active, the owner clicks a pencil in the current chat, chooses a browser tab in the browser's own picker, selects a rectangle on one captured frame and sends it to the project, chat and architect pinned when capture began. A short comment and marks on the image are optional. The no-comment path is valid and quick. A comment, if present, travels with the same image as one message, not as a second automatic message.

This phase uses browser APIs and canvas only. No OS-wide drawing overlay, screenshot library, native helper, persistent recording, cross-device access or Windows/Mac native phase. Native OS capture is deferred. Never actually capture a user's screen in tests or validation; use mocked streams and synthetic frames.

## Interaction and lifecycle

1. Pencil click directly invokes feature-detected `navigator.mediaDevices.getDisplayMedia` under a focused, secure browser context and transient user activation. Show clear instructions to choose a browser tab. Request video without audio. Browser selection and permission are controlled by the browser each time; never promise a silent picker or access to a specific tab. Display-surface hints are not security restrictions.
2. The user chooses the source. Confirm that it is a browser tab when the platform exposes reliable surface information; if tab-only scope cannot be established, fail closed with an honest unsupported explanation rather than silently accepting a whole screen or window. If the picker is cancelled, denied or unsupported, leave the active voice session, chat and draft intact; no send occurs.
3. Freeze one decoded frame from the chosen source into a local canvas, then stop every track immediately in a `finally` path on success, failure and cancellation. Never keep a live stream while drawing, sending or talking. Dispose temporary frame and object URLs when no longer needed. Do not read or stop the microphone's separate voice tracks.
4. Display the frozen frame for rectangular selection. Map the drawn rectangle from the displayed image's actual content bounds to source pixels: account for CSS scaling, letterboxing, browser zoom and device pixel ratio without double-applying DPR; clamp to the source frame and reject zero-area selections. Crop into a canvas at source-pixel resolution. Optional marks are rendered into the cropped image in that same coordinate system.
5. Make the quick path explicit: after selection, one «Send» action sends the crop with an empty comment. «Add comment / mark» opens optional editing before that same send; editing never auto-sends another copy. The pinned destination is captured at invocation; if the project/chat/architect changes or is no longer valid, show the pinned destination and require an explicit reselect/retry rather than silently sending elsewhere.
6. Include only context actually available from the trusted application: pinned project/chat/architect, visible Vabes section and a URL only when reliably known and appropriate to the selected tab. A cross-origin captured tab does not grant access to its URL, DOM or file. File path and line number require trusted app/editor metadata linked to the capture; otherwise say unknown. Do not infer exact context from image contents as a fact.

## Message contract and capability gate

One stable message/request ID binds destination, image bytes, optional comment and trusted context. Empty comment with a valid image is accepted; reject an empty text-only message. Preserve normal server authentication, origin, project scope, size/type limits and existing authorization. Present success only after an acknowledged result; retry with the same ID is idempotent. On ambiguous delivery show pending/unknown and reconcile, not a second message. If context changes, preserve the draft and require explicit user action.

The current `app/lib/monitor-chat-api.mjs` validates nonempty text and `app/lib/planning-architect-cli.mjs` builds text prompts. A path pasted into a text prompt does not make the agent see pixels. Before enabling send, require an explicit capability check for the selected, already authorized provider/model **and** an implemented adapter path that actually transfers the image in that provider's supported form. Use the existing authorized billing route and its permission boundaries. If either capability or transport is unavailable, show «image input not supported by this connection», preserve the draft and offer an explicit retry after a user-selected supported connection; never silently switch model, provider, account or paid API.

Keep image data scoped to the pinned project and chat, avoid raw images in logs or unnecessary history, define retention/cleanup with the existing storage policy, and avoid embedding secrets in URLs or metadata. No OCR, hidden screen reading or extra access is implied.

## Acceptance

- Synthetic frame and mocked media API: picker invoked only by direct user action; one frame is captured; all capture tracks stop on success, exception and cancellation, while voice tracks remain running.
- Picker denied, unsupported API/WebView, missing secure context, unavailable or unverifiable tab surface, navigation and destination switch: no unexpected send or voice interruption; clear reason and retained draft where applicable.
- Crop correctness for browser zoom, DPR 1 and 2, resized previews, letterboxing, reverse drag, boundary clipping and zero-size selection; optional marks stay aligned.
- A crop with blank comment yields exactly one image message; crop plus comment/marks yields one combined message; repeated click/retry and network uncertainty cannot duplicate it.
- Fixture with a vision-capable fake adapter proves real image bytes reach that adapter under the pinned project/chat/architect; a text-only or unknown provider blocks image send visibly and cannot fall back to paid routing. No real provider calls.
- Context fixtures cover known section/URL, unknown cross-origin URL and missing file/line; no invented metadata. Separate live acceptance on a supported browser is a later owner-authorized activity; distinguish source, offline tests, runtime application and owner acceptance.

Reference: MDN, [MediaDevices.getDisplayMedia()](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getDisplayMedia): secure context, transient activation, permission on every call, user-controlled selection and browser compatibility. Those conditions govern actual browser behavior.
