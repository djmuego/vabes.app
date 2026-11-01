# Vabes — immediate UI layout preview for Cursor / Composer

This is a direct standalone owner task for Cursor with Composer, NOT a task to start through an agent cycle. Deliver a working, reviewable visual prototype now. Use the existing approved Codex architecture and verify Composer is actually available in the supported Cursor setup. Do not silently substitute a paid API/model. Claude Code automated work is paused until at least Monday 2026-11-02 11:00 Asia/Bangkok; no Claude jobs. Codex is for architecture/review and must not consume the final10% reserve in automated work. The owner wants to see every planned area and tell us what belongs where before backend implementation. Do not spend this task implementing the full roadmap.

## Workspace and boundaries

The actual project is D:/project/vabes.app; D:/project/vibes.app is the old path. Read the current CLAUDE.md, BOARD.md, Obsidian/00 Главное/00 Карта исполнения vNext.md and latest owner request registry. Preserve concurrent work. Existing Home/shared UI ownership is with the chief architect. If this task is not that owner, use a NEW isolated app/ui-layout-preview directory and an isolated local preview entry rather than overwrite active app/index.html, flow-home.js, owl-chat.js, native widget or current theme/audio sources. Reuse actual assets and components read-only. Do not start/stop/restart agent cycles, alter tokens/settings, send Telegram, call paid providers, deploy, push, or replace a working launcher. Do not use existing occupied preview ports. Any preview helper runs hidden and serves only this preview locally. No dependency installation or whole-product rewrite is needed merely for the layout.

Product/domain: Vabes / vabes.app. Product family: WebMoon Pro. Default mascot name for all customers: Sofa (RU Софа), renameable in Settings. Three appearances: natural, wingless metal robot, wingless/legless semi-hologram. Use the CURRENT accepted source assets. The latest hologram and Home-only thought fixes must survive. Never introduce the old V mark or another duplicate owl as a logo without owner review.

## Deliverable

Build an interactive visual layout with working navigation, tabs, drawer, settings sections and layout states. Clearly label the entire prototype as a preview. Unimplemented controls show 'В разработке / Planned' and open a concise explanation; do not fabricate backend success, real quotas, messages, process activity or licenses. Fixture data is allowed ONLY with a visible demonstration label. Prefer unknown metrics to fake live data. Preserve the real application and registry. No automatic migrations, project creation or real actions.

Keep the minimalist warm gray visual style and current light/dark themes, harmonious spacing, readable RU/EN typography and keyboard navigation. Do not add a wooden hollow, nest frame or decorative arc around Sofa: the owner rejected it. Provide compact desktop layout plus a reasonable narrow-screen version.

## Complete sidebar structure

Work: Home; Chat with Sofa; Projects; Cycles; Questions and decisions.
Analysis: Reports; AI logs.
Resources: Knowledge and learning; Integrations.
Connection: Remote control.
Bottom: Settings, with About/WebMoon Pro inside it. Small WebMoon product links may be a separate footer group, using only verified existing links.

Knowledge and learning tabs: My documents/shared project sources; School; Guides and interactive tour; Author methodology or custom process; Articles; Prompts; Skills; Plugins; My skills/scenario builder. A catalog item is different from an activated connection. Explain type, use, level, source/license/version, compatibility and permissions; install/build actions remain explicit planned previews unless already implemented. Reading must not execute external code.

Integrations: provider/AI-tool adapters, MCP connections and diagnostics. A single supported tool may take the architect role; never require three subscriptions or claim a subscription is an API entitlement.

Remote control: Telegram controller; web controller; devices/pairing; mobile companion. Mark future capabilities as planned, no pretend working remote access.

Settings subpages: General/language; Appearance; Sofa/name/character/help level; Motion and behavior; Sounds; Voice/microphone/wake phrases; Providers and MCP; Notifications; Telegram and report schedule; Decision/autonomy modes; Runtime/system metrics; License and devices; Privacy/security; Team/access where future; Storage/backup/history; About WebMoon Pro. Group closely related items if needed without putting all fields on one long page.

## Home and chat layout

Home retains the large current Sofa with surrounding provider/project cards and connection paths. Move 'Open questions' next to Projects / Orchestrator mode in the action row. Remove the decision-first / wait 240 minutes / handoff policy wording from below Sofa; show these settings only in their relevant Settings section, without changing any actual policy.

Under Sofa reserve a clean compact conversation area: actual/demo-labeled user and Sofa lines, text composer, send and microphone. Full 'Chat with Sofa' is a separate page. All chat representations use ONE preview conversation store and preserve draft/history when navigating; never create duplicate microphones or speech players.

Quick chat opens as a smooth right drawer. On a wide screen it reserves about 360-400px rather than covering half the center; on narrow screens use a usable full-width presentation. Close button/Escape, focus restore, reduced motion. A top button beside the bell opens the same drawer. Include file attachment cards in the full-chat preview, with filename, type/size, remove and honest unimplemented delivery state. Do not actually read/upload arbitrary files or send them to a provider.

Review the source of Luna's Conversation at D:/project/AI-Assistant-Luna/luna/apps/web/src/screens. Reuse suitable implementation patterns. app/conversation-luna already has eight extracted helpers and a bounded UI reference WITHOUT the current-task card; three offline tests passed. app/voice-live-luna is isolated copied voice code, not proof of a wired live conversation. Do NOT copy the 'Current assignments' block from Luna, entire user data, accounts, credentials or another product's branding. Respect the React/RPC differences instead of saying copied TSX is running integration.

## One-click answers

A predefined answer/decision button immediately submits that ONE chosen answer without an additional Send click. Custom text still uses Send. Show pending/accepted/error, block duplicates, keep a failed answer retryable. Preview only changes preview state and says it was not delivered to a real architect. Real rights/explicit sensitive-operation requirements are never bypassed by a visual button. An expired question is not actionable. Do not treat choosing a voice/persona setting as permission to run a cycle.

## Header

Harmonize connection, date/time and FIVE independently hideable gauges: CPU, RAM, disk capacity, network throughput, Vabes own CPU/RAM. OS name is metadata beside the date. Use real existing read-only values or explicit unavailable/demo labels. No invented combined load index or fake percent for unknown network capacity. Do not spawn shells for animation frames. Include visible layout state with one gauge hidden.

## Sofa interactions to demonstrate

Thought ICONS only on Home, near the opposite ear/eyes, tied to a demonstration-marked process event and finite four-second lifetime. Identical polling does not prolong or replay them. Hide immediately when docked in the header or leaving Home. Important TEXT bubble is a little left above the head; coordinate both without overlap. Do not restore huge persistent thoughts.

Normal page navigation keeps Sofa at home in the upper menu; do not automatically land on page titles. Explicit pickup/cursor-follow is a future interaction with cancel/home return, not global mouse tracking. Show controls/description as preview if not implemented.

Include demonstrable distinct natural/metal/hologram motion states without rewriting the current rigs: natural coherent wings/body/feet, metal controlled propulsion without wings, hologram controlled light hover without feet/wings. True speech should eventually drive a subtle beak/jaw movement; preview may label a local speech-motion demo, not pretend a provider is connected. Success is a short event-driven happy reaction, never repeated on polling. Notification choice: bird chirp or spoken message, plus mute/text mode. Idle chirps are rare, calm, independently configurable, and must not play automatically in the preview. Respect current sound assets and ownership.

Settings previews include four assistance levels (school/learning, beginner, experienced, Pro), independent character/tone (friendly, calm, humorous, strict/direct mentor), personal name, motion, sound assignment/volume, wake phrase and sensitivity. Strictness does not change truthfulness or permissions. Speaker recognition is a future option, not already verified biometric protection.

Four small playful icons only on Home: whip, candy, water hose, proposed rubber duck. Select prop then provider card; Sofa/prop wind-up, contact and brief card recoil/spark, then reset. Whip targets an inanimate card, not Sofa. This is COSMETIC ONLY: NO commands, status refresh, real task progress, agent prompts, queue/priority changes, network/provider calls or costs. Click sound only after a deliberate preview action and if sound is enabled; keep moderate volume. Provide mute/reduced-motion, cancel and bounded repeated clicks. If implementation time is limited, show placement plus one short representative effect, accurately label remaining ones.

## Onboarding and planned screens

Preview activation first (Vabes license distinct from AI keys), appearance/name/help level/tone, development category, small suggested skills, project folder, supported tool/architect role, methodology/custom process, permissions and explicit first start. No actual key acceptance/activation, folder mutation or automatic jobs. Include editor/scenario-builder layout, report date range/PDF/Telegram layout, project add/edit/agent assignment, quota waiting and question/decision states using only clearly labeled fixtures. Reuse existing functioning views read-only where safe.

Near the end of the project a separate task will build the complete Sofa-guided tour. Put its entry under Knowledge and learning > Guides: start, next/back, skip lesson, skip tour, repeat and written manual. For this preview show placement and a few labeled sample steps only, not a claim of a complete tour.

## Website copy handoff only

Record a brief handoff for the existing site owner, not a production deployment: 'Будущее начинается с одной идеи.' / 'The future starts with one idea.' is a proposed headline, not yet a confirmed replacement. Suggested explanatory idea: describe the desired result; Sofa helps turn it into a plan, choose suitable tools and move through implementation and verification using the Vabes methodology. Do not promise error-free software, complete autonomy, a specially trained model or all future catalog features as already delivered.

## Review and completion

Show the prototype early and provide the exact local opening link/path, screenshots of Home and drawer/full chat at desktop and narrow width, and a short Russian list of which elements are visual stubs vs reused working UI. Keep internal comments/commit text English; user documentation Russian. Add a compact report to Obsidian/40 Работа and link it from the execution map without marking unimplemented functions complete. Checks should cover navigation, one conversation/draft, one-click answer, drawer close/focus, expiry/header thought suppression, accessible tabs and zero real control/provider calls. Do not broaden tests or backend work beyond this layout review. Do not publish/push or mass-restart anything. Stop at a reviewable prototype and let the owner comment on placement.


## Latest owner additions

External HTTP(S) links open outside Vabes in another tab/window, preserving the app and unsaved settings; internal navigation stays in-app. Current Gemini/ElevenLabs links ALREADY have target=_blank and noopener/noreferrer in source and embedded HTML, so validate the real host behavior rather than claim a fix from re-adding attributes. In a future native shell use its controlled external-browser path. Do not bypass authentication or open arbitrary executable schemes.

Individual cycle/provider/model stop must be obvious enough for a beginner: clearly named performer, one visible pause control, scope explicit. Current Projects > Vabes > Sonnet/Claude Code card has a power button. Never mistake 'pause this performer' for 'pause whole project'. Show owner-reserve stop reasons, unknown quota and resume eligibility truthfully; no fake quota detection. Unknown percentages are not derived from iteration counts.

Optional future tamagotchi idle flyaway is P2 at the END of the queue: after long idleness, visit a safe app perch/title and return, configurable, cancelled by important events and reduced-motion. Normal page navigation still stays docked; do not implement global cross-app window movement in this preview.
