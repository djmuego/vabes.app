# WM-CONTRACT — Request to the WebMoon project: Vabes entitlement and device-link contract

Status: **proposal from the Vabes architect, 2026-11-11. Not a decision of the WebMoon project.** It answers the five requirements of `D:\project\vabes.app\plans\webmoon-vabes-entitlement-gap-1110.en.md` (identity binding, product scope, transport, verifiable result, contract fixtures) with one concrete design. The WebMoon architect reviews it, changes what does not fit the platform, and schedules it as WM-* slices in the WebMoon repository. Nothing in WebMoon is changed by this document. No Vabes agent edits WebMoon code.

This is a technical proposal. Licence terms, refunds and personal-data handling need legal review before sale.

## What Vabes needs, in one paragraph

Owner decision, 2026-11-21. WebMoon activation keys are required for Free and paid editions. Free allows one project and a limited feature set. Confirm remaining Free caps before release. The first Windows 1.0 installer ships after the project and the licence flow pass acceptance.

A Vabes installation proves which WebMoon workspace it belongs to without ever holding a WebMoon password or a long-lived bearer token, receives a short signed statement of rights bound to that device, can refresh it, and learns about revocation. The customer manages licence, devices and activation keys in the WebMoon cabinet.

## Platform assumptions (correct them if wrong)

- Laravel admin app; Sanctum tokens for the cabinet; internal `ProductEntitlementService` and `EntitlementProcessor` grant workspace-scoped rights after a settled payment; no Vabes route exists (audit of 2026-11-10).
- Product identity is the Registry slug; proposed slug: `vabes`.
- Commercial right and ProductInstance are different entities. ProductInstance foundation (WM-767A) is blocked. **This contract depends only on the workspace entitlement and on a new device table.** When ProductInstance exists, "Vabes installation of a workspace" can become its instance and devices can reference it; device rows must not be presented as a ProductInstance substitute.

## Flow: device link (modelled on the OAuth device authorisation grant, RFC 8628)

1. Vabes → `POST /api/v1/vabes/device-links` (no user auth; rate-limited per IP and per fingerprint hash)
   Request: `{ "device": { "name": "ALEX-PC", "platform": "win32", "app_version": "7.4.0", "fingerprint_hash": "sha256:…", "public_key": "<Ed25519 public key, base64url>" } }`
   Response `201`: `{ "link_id": "…", "user_code": "KXT4-9PQM", "verification_uri": "https://admin.webmoon.pro/link", "verification_uri_complete": "https://admin.webmoon.pro/link?code=KXT4-9PQM", "expires_in": 900, "interval": 5 }`
2. The customer opens the verification page in a browser, signs in to WebMoon with the normal cabinet session, selects an authorized workspace and confirms the device. First activation redeems a WebMoon key, including a no-cost Free key. An already activated workspace can connect a device subject to the existing licence's device policy. The activation key is entered on this WebMoon page.
3. Vabes → `POST /api/v1/vabes/device-links/{link_id}/claim`, signed by the device key (see "Request signing").
   Responses: `202 { "status": "pending" }` · `200 { "device_id": "dev_…", "entitlement": "<JWS>", "server_time": 1794370000 }` · `403 { "error": "denied" }` · `410 { "error": "expired" }` · `409 { "error": "device_limit", "manage_uri": "…" }` · `404`.
   A link can be claimed once.

## Refresh, key activation from the app, unlink

- `POST /api/v1/vabes/devices/{device_id}/entitlement` (device-signed) → `200 { "entitlement": "<JWS>", "server_time": … }` or `403 { "error": "revoked" | "device_reset" | "no_entitlement" | "trial_ended" }`.
- Optional, only if in-app key entry is wanted later: `POST /api/v1/vabes/devices/{device_id}/keys` (device-signed, `Idempotency-Key` header) body `{ "key": "VABES-…" }` → `200 { "entitlement": … }` · `404 key_unknown` · `409 key_used` · `422 key_format` · `429`.
- `DELETE /api/v1/vabes/devices/{device_id}` (device-signed) → `204`; frees the slot according to the reset policy.
- `GET /api/v1/vabes/signing-keys` → `{ "keys": [ { "kid": "…", "alg": "EdDSA", "public_key": "…", "not_before": …, "not_after": … } ] }`. Vabes ships with a pinned key set; this route only announces planned rotation.

## Request signing (proof of possession, no bearer token)

Headers: `X-Vabes-Device: <device_id or link_id>`, `X-Vabes-Timestamp: <unix seconds>`, `X-Vabes-Nonce: <random 16 bytes, base64url>`, `X-Vabes-Signature: <Ed25519 signature, base64url>` over the string `METHOD "\n" PATH "\n" TIMESTAMP "\n" NONCE "\n" SHA256(body)`. The server verifies with the public key stored at link creation, rejects timestamps outside ±5 minutes and replayed nonces (store for 10 minutes).

## Entitlement (the verifiable result)

Compact JWS, `alg: EdDSA` (Ed25519), header `kid`. Signing with libsodium in PHP (`sodium_crypto_sign_detached`). The private key lives outside the database (secret store or environment of the app server) and never leaves WebMoon.

Payload:

| Field | Meaning |
|---|---|
| `iss` | issuer URL |
| `prd` | `vabes` |
| `eid` | entitlement id |
| `wid`, `uid` | workspace id, user id |
| `did` | device id |
| `dfp` | device fingerprint hash as sent at link time |
| `dkt` | SHA-256 thumbprint of the device public key |
| `edition` | `free`, `basic` or `pro` |
| `basis` | `trial` or `license` |
| `caps` | `{ projects_max, agents_max, devices_max, archive_days, features[] }` — numbers, so tariffs change without a client release |
| `iat` | issue time |
| `refresh_after` | when the client should refresh (proposed: issue + 3 days) |
| `offline_until` | last moment the client may run at full rights without a refresh (proposed: issue + 21 days; the Vabes canon allows 14–30) |
| `trial_until` | end of trial, or null |
| `updates_until` | builds released before this moment are covered (purchase + 12 months) |
| `jti` | unique id of this statement |

Revocation is delivered by refusing refresh; no revocation list is needed because of `offline_until`.

## Editions (from the Vabes tariff canon; prices are not part of this contract)

| | Trial (Pro) | Basic | Pro |
|---|---|---|---|
| `projects_max` | null | 1 | null |
| `agents_max` | null | 5 | null |
| `devices_max` | 1 | 1 | 2 |
| `archive_days` | 30 | 7 | 30 |
| `features` | analytics, telegram-local | — | analytics, telegram-local |
| duration | 5 days, no auto-charge | perpetual, updates 12 months | perpetual, updates 12 months |

One trial per WebMoon account and per device fingerprint hash.

The Free contract fixes `projects_max: 1` and uses the edition's limited capability list. Publish the entitlement basis mapping and remaining Free caps in the versioned contract. Listing a Free plan in the product catalogue alone grants no active Vabes installation.

## Activation keys

- Format `VABES-XXXXX-XXXXX-XXXXX-XXXXX`: Crockford Base32 without I, L, O, U; 19 random symbols (95 bits) and one check symbol.
- Stored as HMAC-SHA256 with a server-side pepper, plus the first five symbols for support lookup. The clear key is shown once at generation.
- States: `issued` → `redeemed` (workspace, user, time) → optionally `revoked`. Single use. Batches with edition, optional expiry for unredeemed keys, and a label (partner, gift, bundle).
- Redemption creates or upgrades the workspace entitlement through the same internal service that a settled payment uses. Consume the key and grant the entitlement in one transaction. Retries can return the existing result to the original authorized workspace. The same key cannot be redeemed by a second workspace.

## Devices and reset policy

Table of devices per workspace and product: id, name, platform, fingerprint hash, public key, status (`active`, `reset`, `revoked`), activated, last seen, reset time, entitlement id; nullable reference to a ProductInstance for later.
- Slots: `devices_max` of the edition.
- Self-service reset in the cabinet frees a slot at once; proposed limit: one free reset per 30 days per workspace (the Vabes canon marks this as a draft), further resets through support.
- Anomaly rule: several different fingerprint hashes for one licence in a short time → flag for review, block new links, do not revoke existing devices automatically.

## Cabinet pages

- `/link`: the approval page described above, usable on a phone.
- Product card "Vabes" with short tabs: Overview (edition, state, updates until, download, renew updates), Devices (list, reset, "1 of 2"), Keys (redeem, history), Downloads (builds covered by `updates_until`). Invoices stay in the common billing section.
- Admin: key batches, entitlement and device lookup, manual revoke and reset, anomaly queue, audit log.

## Error model

JSON `{ "error": "<code>", "message": "<human text>", "retry_after"?: seconds }`. Codes used above plus `rate_limited`, `maintenance`, `bad_signature`, `clock_skew`. Network or server failures must be distinguishable from "no right": never answer `403` for an internal error.

## Contract fixtures (required before Vabes enables the adapter)

Published by WebMoon as test vectors with a **test** signing key: valid full; valid trial; expired trial; missing entitlement; wrong workspace; wrong product; device limit; denied link; expired link; claim replay; key used; key unknown; revoked on refresh; device reset on refresh; bad signature; clock skew; key rotation (two `kid`s); maintenance.

## Security notes

The first pilot also requires an unactivated client, activation with a Free key, one allowed project, a blocked second project, and concurrent attempts to redeem the same key.

- Rate limits on link creation and claim polling; user codes of at least 8 symbols from an unambiguous alphabet, valid 15 minutes, compared in constant time.
- The approval page shows the device name supplied by the client as untrusted text.
- All routes over HTTPS only; no secrets in URLs (the user code is not a secret after approval, but do not log full `verification_uri_complete`).
- Personal data sent by Vabes is limited to device name, platform, app version and two hashes.
- Audit log entries for link approval, key redemption, device reset, revocation.

## Suggested slices for the WebMoon backlog

1. Registry entry `vabes`, edition and caps mapping, entitlement basis `trial` / `license` with `updates_until`.
2. Signing key management and the JWS issuer with test vectors.
3. Device table, link flow routes, request signature verification.
4. Approval page `/link` and the Vabes product card.
5. Activation keys: batches, redemption, admin.
6. Refresh, revoke, reset policy, anomaly flag.
7. Published contract document and fixtures; staging environment for the Vabes adapter.

## Open questions for the WebMoon architect

1. Is the proposed slug and the dependency on `workspace_entitlements` only acceptable until ProductInstance lands?
2. Where should the signing key live in the current hosting set-up?
3. Is a public, unauthenticated link-creation route acceptable with the stated rate limits, or should link creation start from the cabinet?
4. Which billing event creates a `license` entitlement for a one-time purchase, given that `/api/v1/checkout/purchase-intents` answers 501 today?
