# AUD-24 — Account and licence page; retire local password sign-in

Priority: P1 · Block 6 · Findings: L-01, S-05 · Depends on: AUD-23 · Global rules: `00-README.en.md` · Design: `docs/audit-2026-11-11/07-cabinet-webmoon-activation.ru.md`, sections 2, 6, 7

## Context

`/account/` is served by `app/lib/account-node-handler.mjs` with a strict CSP. Behind it `app/lib/account-auth.mjs` runs better-auth 1.7.19 on `node:sqlite` with **e-mail and password** sign-up (`emailAndPassword.enabled: true`), which contradicts the canon: "Vabes … never implements a second password store" (`plans/owner-profile-activation.en.md`). On the live board the module is unavailable (503) because the runtime is Node 22.14; AUD-04 fixes the runtime, which would make the contradictory sign-up live. `app/lib/account-profile-store.mjs` and `account-profile.mjs` keep a local profile (avatar, age and experience flags) keyed by the better-auth account. `app/lib/webmoon-license-bridge.mjs` defines the seam `createWebmoonLicenseBridge({ transport, verifyEntitlement })` with `status`, `activate`, `revoke`.

The WebMoon side (device link, entitlement issue) does not exist yet; see `prompts/WM-CONTRACT-vabes-entitlement.en.md`.

## Goal

The account page shows the real licence state from AUD-23 and offers "sign in through WebMoon" by device link, working end to end against a local mock of the WebMoon contract; no password is ever entered in Vabes.

## Scope

1. **Switch off local password sign-up and sign-in.** Owl setting `account.localPassword` (default `false`). When false, the better-auth e-mail/password routes answer 404 and the page shows no password fields. The database file `accounts.sqlite` is kept untouched. Removal of the dependency is a later decision of the owner.
2. **Local profile without a login.** The profile store works for a single local profile (`local`) until a WebMoon identity is linked; after linking, the profile is associated with the WebMoon user id from the entitlement (`uid`). Existing profile rows are preserved and mapped; nothing is deleted.
3. **Transport interface** (`app/lib/license/webmoon-transport.mjs`): `startLink({ device })`, `claimLink({ linkId })`, `refresh({ deviceId })`, `activateKey({ deviceId, key, idempotencyKey })`, `unlinkDevice({ deviceId })`, each returning typed results with the error codes of the contract note. Requests after the link are signed with the device key (AUD-23). HTTPS only; base URL from the setting `license.webmoonBaseUrl`; 10 s timeout; no retry storms (at most three attempts with back-off, user-visible state between attempts).
4. **Mock server** `tools/webmoon-mock.mjs` for development and tests only: implements the same routes with the dev issuer from AUD-23, a fake approval page and scenario switches (pending, approved, denied, expired, key used, revoked, device limit). Starts only when invoked explicitly; never bundled.
5. **Bridge wiring.** Provide `transport` and `verifyEntitlement` to `createWebmoonLicenseBridge` only when `license.webmoonBaseUrl` is set; otherwise it stays `configured: false` exactly as today.
6. **Account page** (keep the strict CSP; no inline scripts):
   - left card: avatar, display name, edition badge;
   - right card: licence state in words, updates-until date, this device name, next refresh time, offline-until date when relevant, reason text for `error` and `expired`;
   - actions: «Войти через WebMoon» (shows the user code, opens the verification page in the default browser, polls the claim with the interval from the server, can be cancelled), «Обновить права», «Управлять в кабинете WebMoon» (external link), «Отвязать это устройство» (confirmation dialog);
   - while the contract is not configured: the actions are visible but disabled with the explanation «Подключение WebMoon ещё не настроено» — the same honest state as today.
7. **States and texts** for every reason code (network error is never shown as an invalid key; denied; expired code; device limit with a link to the cabinet; revoked; clock problem). Russian and English pairs; brand-book wording.
8. **Privacy.** The page receives only the projection from AUD-23. The user code and link id live in memory only. Nothing about the licence goes to localStorage, logs or chat.

## Out of scope

Real WebMoon endpoints; purchase flow; trial start without WebMoon; enabling `license.enforcement = enforce`; removing better-auth from `package.json`.

## Mode

IMPLEMENT in a worktree; apply after AUD-04. Owner-present walkthrough against the mock.

## Tests

- Password routes return 404 when the switch is off; existing account tests are updated or split accordingly, with the reason recorded.
- Transport against the mock: each scenario maps to the expected result code; signatures verified by the mock; idempotent key activation.
- Link flow state machine in the page as a pure reducer (idle → code shown → polling → approved | denied | expired | cancelled | network error).
- Projection only: a test asserts the token string never reaches the page payload.
- Profile mapping preserves existing rows (fixture database copy).

## Acceptance (PASS), owner-present with the mock

Sign in through the mock: code shown, approval on the mock page, state becomes «Пробный до …» or «Pro»; «Обновить права» after switching the mock to "revoked" gives the restricted state with the right text; unplugging the network shows the network text, not an invalid-key text; no password field exists anywhere; the page passes its CSP without violations.

## Stop conditions

Any requirement would store a WebMoon password or a long-lived bearer token in Vabes; the mock would have to be shipped in the product; existing profile data could be lost.
