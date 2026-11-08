# Independent review brief — Vabes release, licensing, security, shared code

Status: review only. The owner will dispatch reviewers and choose among proposals. Read `.business/Коммерческая поставка — упаковка, защита и общие библиотеки.md`, `.business/Установка и первое подключение.md`, `Obsidian/40 Работа/План коммерческого выпуска — установка, ключи и безопасность.md`, `Obsidian/40 Работа/Тарифы Vabes — локальная лицензия и WebMoon Connect.md`, and `Obsidian/00 Главное/00 Карта исполнения vNext.md`. Current Vabes source is `D:/project/vabes.app`. Inspect Luna source read-only.

## Common rules

Verify actual source/tests before calling any feature implemented. Separate observed defect, plausible risk, and optional improvement. Do not run or stop live cycles; change keys, licenses, subscriptions, permissions, or production services; send messages; or deploy. Never quote secrets, private logs, personal paths, or customer data. Use primary sources for unstable platform/security facts. Preserve the owner's local-first data model. Obfuscation is not a guarantee of source secrecy.

Each reviewer adds an attributed subsection below `### Рецензии` in the Russian report, with: evidence; user impact; priority (P0/P1/P2); proposal; acceptance test; dependencies/owner decisions; confidence. If working simultaneously, write separate English notes under `plans/release-review/findings/` and let one consolidator translate them into the Russian report to avoid collisions. Do not overwrite accepted owner decisions.

## A — installers and onboarding

Audit `launch/`, package/runtime dependencies, hard-coded developer paths, Windows widget, and macOS portability. Compare a thin native shell, Electron/Tauri, and bundled Node against actual Vabes requirements; recommend a small Windows spike and distinct Mac spike. Test package size, RAM, cold start, one supervisor/process lifecycle, no console windows, update/rollback, clean uninstall, and preserved user data. Walk through key → language → hero/skin → age/experience → speech/mic consent → provider discovery → first safe task, with skip/resume and offline failures. Return a platform readiness matrix.

## B — licensing, security, privacy

Reconcile old contradictory post-expiry, device-count and fingerprint proposals. Define client/server entitlement contract, offline behavior, transfer/recovery, signed update and rollback. Audit all local API controls, Origin/CSRF/XSS, file scope, plugins, secret stores, logs, archives, build dependencies and signing. Distinguish product-copy deterrence from customer-data security. Return reproducible findings and owner-only decisions, without claiming client-side secrets can be hidden.

## C — Luna/Vabes shared library

Compare `app/voice-live-luna/README.md` with current Luna code read-only. Confirm the copied transport is not wired into Vabes live conversation. Choose one small platform-neutral module; specify its versioned API, adapters, dependency/license audit, tests in both products, release/pinning and rollback. Exclude credentials, user content, brand-specific prompts and OS-specific helpers. Never import directly from a sibling directory on the developer machine.

## D — completeness

Cross-check the report against settings, galaxy, installer and vNext plans. Look for missing user journeys, child/privacy/accessibility modes, data recovery, support, landing-site claims and conflicts between planned/working features. Flag the hero-count and role mismatch. Propose only requirements with evidence, rationale and an acceptance criterion.

End each review with its three highest-value recommendations and unresolved owner decisions. No implementation is authorized by this brief.
