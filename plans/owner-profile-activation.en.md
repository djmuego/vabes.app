# Owner profile and activation handoff

Status: 2026-11-09. The Vabes profile page is a local UI shell. It does not authenticate a WebMoon account or validate a trial/full license. The developer-only `licenseActive` flag under Settings is not a commercial entitlement. Product terms remain in `.business/Коммерция — тарифы и бюджет.md` and `.business/Коммерческая поставка — упаковка, защита и общие библиотеки.md`; this file is an implementation contract, not a second pricing canon.

## Existing boundary

- Vabes owns the local UI, device-bound client state, and cycle access checks.
- WebMoon owns account authentication, password change/recovery, activation-key issuance, entitlement signing, expiry/revocation, and device transfers.
- No password, activation key, private signing key, or full entitlement token goes to localStorage, chat messages, logs, or a renderer-facing status payload.

## Server-to-client contract to implement

1. WebMoon exposes an authenticated profile read and a supported password-change/recovery flow. Vabes opens that flow in an authenticated WebMoon context; it never implements a second password store.
2. First activation accepts a key only over the authenticated channel. WebMoon returns a signed, versioned entitlement with product, edition, trial/full status, validity, device binding, and revocation/renewal metadata. The private signing key stays server-side.
3. Vabes verifies the signature and expiry in the local trusted process before enabling licensed functions. The renderer receives only a minimal status projection (`unactivated`, `trial`, `full`, `expired`, `offline-grace`, or `error`) plus edition/expiry when safe to show.
4. Trial start, full activation, device transfer, offline grace, and revocation need idempotent server operations and explicit error states. Activation must never be inferred from the developer `licenseActive` switch.

## Acceptance before enabling the page controls

- A real account can sign in, view its verified identity, change and recover its password through WebMoon, and sign out without losing local projects.
- A valid trial key and a valid full key show distinct server-confirmed states. Invalid, expired, revoked, reused-on-another-device, offline, and server-error cases cannot unlock features.
- Secrets do not appear in browser storage, frontend bundles, console logs, analytics, or chat history; tests use synthetic keys and mock entitlements.
- An integration test covers activation, app restart, offline grace, revocation, and a device transfer. The existing local cycle runner remains unchanged until those checks pass.

The UI currently keeps password and activation buttons disabled with an explicit reason. The WebMoon backend owner supplies verified endpoints and a signed entitlement contract before Vabes connects them.
