# Desktop companion, notification and brand-language contract

Owner decisions: 2026-11-03. Status: documented requirements; implementation, playback and served verification have not occurred in this slice. Extend existing W01/W06/W07/W103/W108/W110/W117–W120; audience behavior reuses W104. Do not create a second queue. Current FREEZE-HOME, source-release and operational boundaries remain in force. User-facing counterpart: [desktop hero](../../.business/galaxy/Настольный%20герой%20и%20уведомления.md). Related [2D/workplaces](16-2d-skins-and-workplaces.en.md), [voice identity](14-voice-identity-and-local-tts-pilot.en.md), [event choreography](09-event-choreography-and-scenarios.en.md).

## Brand and copy audit

Product: Vabes; domain: vabes.app. Owl is one replaceable skin, with future dinosaur, alien, frog and other body families. Character identity/personality/name and recognizable voice remain stable per hero. Short skin-themed SFX may vary in timbre while retaining event meaning. No skin change modifies skills, model, permissions or operational identity.

Audit visible UI, settings, Windows title/tray/context/install surfaces, website and accessibility labels. Use hero/character/appearance where the control is skin-neutral. Keep owl-specific language only for that skin and clearly historical records. Use sentence case, with uppercase sentence/label starts and intentional brand spelling. Correct text values rather than hiding inconsistent strings through CSS text-transform. Preserve historical technical Owl filenames, classes, protocol fields and stable IDs. This document does not claim the audit is already applied.

## Required attention-path replacement

The owner rejected existing automatic attention flyby. REQUIRED: remove screen-roaming flight from the automatic notification path, rather than retaining it as an ordinary reminder option. No automatic wandering or unsolicited report narration. Keep a stable user-selected safe anchor. Rare subtle relocation between allowed anchors is separately opt-in and never a routine attention cue.

Default notification presentation: at most one bounded small hop/wave, then a stable unread badge. No repeated nagging, guilt/boredom pressure or increasing spectacle because the user has not answered. Notification read state and operational question resolution are separate. Pointer activity can cancel animation; it cannot acknowledge a task, mark a question read or submit a response.

An enlarged gesture up to half-screen is manual or explicitly opted in for selected event categories only. It is not routine escalation. Clamp to the safe viewport, preserve controls, support dismissal and a reduced-motion alternative. A separately retained manual decorative flight is not reachable from automatic notifications and cannot repair, check or start a cycle.

## One presentation and audio owner

Extend existing home/header/native/hidden ownership. One owner holds the event presentation, active dialogue, audio and animation leases. Transitions transfer state without duplicate bubbles, sound, narration or event replay. Explicit user hiding wins. Bound queues and expire/coalesce obsolete decoration; domain facts remain available independently.

Separate voice, semantic event SFX and ambient channels. Master mute and the existing quiet schedule override each. Reuse app/lib/owl-quiet-mode.mjs and its 23:00–08:00 default rather than adding another scheduler. No routine spontaneous night speech. Quiet volume alone is insufficient: notification frequency, length and relevance also determine distraction.

Use short recognizable completion/problem/wait sounds with skin timbre variants. Describe the confirmed milestone: receipt must not sound like review acceptance. Coalesce bursts and repeated episodes, never tick per token/heartbeat/poll/frame and never drain an old sound backlog on resume. The first Ada–Evi handoff has at most one restrained eligible sound, not repeated congratulations.

Before any TTS/provider request check current channel permission, category, mute, quiet hours, visibility/owner and dialogue validity. Recheck after asynchronous TTS and immediately before native/browser playback or fallback. Carry a cancellation generation/token. A late blob or provider failure cannot bypass the current policy. Dispose stale audio URLs, analysers, queued captions and leases. Forbidden notifications must not incur provider calls.

## Adaptive bubble and answering contract

Use one adaptive bubble per hero/active dialogue, containing event icon, text, optional translation, captions and buttons. A separately placed information display remains a legitimate map module but must not mirror the same active question as competing dialogue. Owner reports approximately 50 prepared icons: verify files, semantic mapping, attribution and readiness before claiming a catalogue exists.

Layout must fit icon/content/buttons, clamp to viewport/work area, expand long text and avoid collisions with captions or other questions. Keyboard/touch alternatives and readable text remain available. Single click selects; an explicit action opens dialogue/work; double-click is an optional additional route. Hero bubble contains task, talk and hero settings. Global widget context/settings are separate.

Playful «Кнут»/«Пряник» belong in the hero bubble as clearly cosmetic, opt-in, interruptible interactions aimed at a project/hub/ship, from the anchor or a short approach. They do not accelerate a job, change priority/permission, invoke cycle APIs or invent success. Any functional counterpart needs a distinct existing backend command and factual acknowledgement.

The same question may be answered by button, text or wake-word/voice. Wake activation and permission for proactive spoken questions are separate toggles. Voice stays off until opted in. Show clear listening state and a bounded capture window; allow immediate stop. Do not treat silence as consent.

Bind responses to questionId/revision, permitted choices, expiry and current context. Never apply a stale generic yes to a replacement question. Distinguish transcript confirmation, response submission and server accepted/applied state. Reject/clarify ambiguity, stale or unauthorized answers using supplied facts. Deduplicate responses using the existing command contract. Cancel capture/TTS/playback when the question closes, resolves, expires or is replaced. Do not speak secrets or key fields.

Proposed adapter fields to settle, not a deployed schema: eventId/episodeId/category/source/freshness; questionId/revision/expiry/status/choices; heroId/skinId; presentationOwner/generation; selected audio channels and shared quiet schedule; transcript/submission/acknowledgement IDs; reason for suppression or rejection. Authority and command validation remain server-owned.

## Onboarding and portal navigation

Guide sequence: language -> safe activation explanation -> hero/skin -> deliberate sound audition and separate speech permission -> short tour. Skip/resume are available, secrets stay in write-only fields, and the tour never starts live work. Optional age band, expertise and explanation depth remain independent; child educational tone and expert concise tone do not confer permissions. Under-six/account protections need their own product scope.

Owner selected: move RU/EN from top bar into Settings; onboarding chooses the initial language. Add a dedicated entry beside the bell for the existing right-side chat drawer and redesign it visually. Right drawer remains default; optional popup presentation, persisted resizable width and preserving conversation on collapse/close are required. Keep routine header minimal with Vabes/selected hero; provider details move to settings. Preserve copy, like/dislike, play/listen/stop per-message actions and useful contextual starter prompts. Inventory the actual vabes.app logo/icon before replacing assets. Restore semantic green for healthy/running/success independently of red brand accents. Other portal sections are a visual design task, not backend feature changes: [Russian planning addendum](../../.business/galaxy/Оформление%20разделов%20портала.md). Current Home is not claimed migrated; the new Galaxy remains its target.

## Verified source snapshot and gaps

Minimal read-only inspection, 2026-11-03. Reconcile line numbers and current writers before implementation.

| Evidence | Observation | Required follow-up |
|---|---|---|
| widget/VabesWidget.cs:26,319–348 | Auto-attention defaults 60 s idle / 300 s repeat / max 3; CheckAttentionReminder invokes StartAttentionFlight. | Remove this automatic roaming path; preserve operational state and manual hiding. |
| widget/OwlFlightMotion.cs:7–10 | Lap = 1.8+12+2.6+4.5; series = 3 laps+2.4 = 65.1 s. | This is source-derived duration, not measured playback or accepted behavior. |
| widget/VabesWidget.cs:184,400–413 | Fixed OwlAvatar and WAV playback. | Do not attribute unsolicited report TTS to native WAV code. Arbitrary native skins remain unimplemented. |
| app/owl-chat.js:169–181,227–232 | Async TTS/browser fallback and architect replies spoken unless speakEvents=false; no common quiet/visibility gate at these call sites. | Wire shared policy before request and recheck after awaits/before fallback. |
| app/lib/owl-voice-policy.mjs:1; app/lib/owl-audio-presence.mjs:1; app/lib/owl-quiet-mode.mjs:4–10 | Existing policy/composition modules and 23:00–08:00 default. | Reuse them; module presence does not prove complete runtime wiring. |
| app/owl-dashboard.js:8; app/mascot/team-preference.js:12 | Existing presentation owner and finite browser skin compatibility checks. | Extend established ownership and publish only actually validated skin capabilities. |

## Evidence behind the design, with limits

- [Microsoft notification guidance](https://learn.microsoft.com/en-us/windows/apps/design/shell/tiles-and-notifications/toast-ux-guidance) emphasizes useful, clear notifications and managing noise. [Windows DND](https://support.microsoft.com/en-us/windows/experience/notifications-and-do-not-disturb-in-windows) supplies user-controlled suppression. [Apple HIG](https://developer.apple.com/design/human-interface-guidelines/managing-notifications) is a complementary notification-design reference, not a Vabes implementation dependency.
- [Mark et al., 2008](https://www.ics.uci.edu/~gmark/chi08-mark.pdf): 48-person laboratory study; faster main-task execution excluding interruption time accompanied greater stress. Do not repeat a universal 23-minute recovery claim or infer benefits from faster completion alone.
- [Stothart et al., 2015](https://carystothart.com/publications/attentional-cost-cell-phone-notification/): phone notifications can impair attention without interaction; call evidence is stronger than text evidence. This is not a test of Vabes or anchored animation.
- [Iqbal and Horvitz, 2010](https://www.microsoft.com/en-us/research/wp-content/uploads/2016/02/253n-iqbal.pdf): 20-person email field study; removing notifications produced mixed user behavior, supporting configurable control rather than universal productivity promises.
- [Brewster, 1998](https://eprints.gla.ac.uk/3241/1/earcons1.pdf): 12-person graphics-tool experiment, fewer wrong-tool errors with earcons. Do not generalize its annoyance results to every sound or user.
- [Hellier and Edworthy, 1989](https://jcaa.caa-aca.ca/index.php/jcaa/article/view/611): repetition, speed and duration increased perceived urgency. Do not imitate emergency signaling for ordinary events.

An anchored wave outperforming roaming is the owner's preference and a product hypothesis to audition, not an established result of these studies.

## Silent fixture acceptance and later audition

Use fake clock, audio sink, TTS, microphone and command adapter; no real provider calls, playback, key reads, live jobs, build or restart in documentation verification.

| Case | Required observable result |
|---|---|
| Routine event, unchanged pending episode, burst, token/heartbeat updates | One eligible bounded cue, stable unread badge, coalescing, no flyby/nagging/false completion. |
| Mute/quiet/hidden before request | No provider request or audio; factual state remains readable. |
| Policy/context changes while TTS awaits, or provider fails | Stale playback/fallback cancelled under current policy; resources released. |
| Home/header/native transition or sleep/resume | Single owner, no duplicated dialogue, sound or backlog replay. |
| Question replaced/expired, stale yes, silence, duplicate response, backend rejection | No wrong-question action or inferred consent; transcript and applied state distinct. |
| Pointer movement, drag and reduced motion | Decoration cancels safely; task/read/answer state unaffected. |
| DPI/multiple screens/narrow viewport/long RU+EN/captions/keyboard | Bubble/actions remain visible and accessible; no competing speech/question bubbles. |
| Cosmetic «Кнут»/«Пряник» | No operational API, priority change or fabricated success. |

After implementation and separate sound permission, run a short manual audition and several-day owner trial for noticeable-but-not-annoying frequency, timbre and placement. Record results, not assumptions. Source-complete, fixture-tested, served and owner-accepted remain separate statuses.

## Future mobile companion: roadmap only

Potential separate client: monitoring, answering current questions and invoking existing authenticated start/stop controls. Optional outbound in-app calls require a verified actionable blockage, explicit opt-in, permissions, deduplication and quiet hours. No routine calls for every event. Network/push/authentication/mobile delivery and deployment are outside this workstream.
