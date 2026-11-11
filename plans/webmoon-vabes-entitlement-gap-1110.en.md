# Vabes ↔ WebMoon entitlement contract audit — 2026-11-10

Status: **BLOCKED on WebMoon contract**, read-only audit. No Vabes license adapter or existing bridge was changed.

## Evidence in the current WebMoon source

- `D:/project/webmoon/admin-app/routes/api.php` publishes Sanctum token issuance (`/api/auth/token`), authenticated `/api/v1/me`, and a `/api/v1/checkout/purchase-intents` endpoint that explicitly returns 501. It publishes no product entitlement status, activation-key, or revocation endpoint.
- `D:/project/webmoon/admin-app/app/Http/Controllers/Api/ProfileController.php` returns user identity and unread conversations; `/me` does not return workspace product rights.
- `D:/project/webmoon/admin-app/app/Support/ProductAccess/ProductEntitlementService.php` is the internal workspace/product access resolver. `D:/project/webmoon/admin-app/app/Billing/Processing/Processors/EntitlementProcessor.php` grants the workspace-scoped commercial right after a settled marketplace payment. Neither is a Vabes transport API.
- `D:/project/webmoon/admin-app/routes/product-launch.php` has only CRM mint/handoff paths; `config/launch.php` defaults to interim mode. `routes/cabinet-launch.php` is also CRM-only and same-origin. These do not establish Vabes SSO or an entitlement exchange.
- A scoped search across `admin-app/routes`, `app`, `database`, and `config` found zero PHP references to `vabes`. The project blueprint `D:/project/webmoon/Obsibian/app/03_Architecture/Product_Connection_Blueprint_WM-759.md` describes a future read-only entitlement-check API but does not define or publish the Vabes endpoint.

## Exact interface needed before the adapter can be enabled

WebMoon must publish a versioned, tested contract that supplies all of the following. The names below describe the required semantics, **not existing routes**:

1. **Identity binding:** a verified exchange from the authenticated Vabes account to a WebMoon user and workspace. The customer cannot choose `workspaceId`, `accountId`, or product slug in a request to gain rights. Define account-link creation, account switching, unlinking, and replay resistance.
2. **Product scope:** a canonical WebMoon Registry slug for Vabes and the workspace entitlement basis (`license`, subscription, trial, etc.). The response must distinguish commercial entitlement from ProductInstance/runtime readiness.
3. **Transport:** `status({verifiedIdentity, product:'vabes'})`, `activate({verifiedIdentity, key, idempotencyKey})` if activation keys are actually sold, and `revoke({verifiedIdentity, entitlementId, idempotencyKey})` if customer-side unbinding is allowed. Publish real HTTP methods/paths, auth mechanism, request and response schemas, status codes, retry rules, rate limits, key handling, and revocation authority. A WebMoon user password or customer PAT must not be stored as a Vabes service credential.
4. **Verifiable result:** a signed receipt suitable for an installed client, or another explicitly trusted verification channel, binding WebMoon user/workspace, Vabes account, product, entitlement ID, edition/capabilities, validity times, issuer/key ID, and active/expired/revoked state. Define key rotation, clock skew, offline policy, and revocation freshness. A plain browser flag or unverified JSON field is insufficient.
5. **Contract fixtures:** positive, missing entitlement, wrong account/workspace/product, expired, revoked, replay, duplicate activation, network failure, and key-rotation cases. Only a WebMoon-confirmed receipt may map to Vabes `active`; transport failures and absent rights remain `unknown` or denied as specified by the contract.

The current `app/lib/webmoon-license-bridge.mjs` intentionally stays `configured:false` without a trusted transport **and** `verifyEntitlement` adapter. `/api/account/me` therefore reports `license.state:'unknown'`; the account UI disables key activation. No provider key or local development switch is accepted as an entitlement.

## Release boundary

No WebMoon files, Vabes application/server/package files, live authentication data, provider/cycle state, server process, Git state, or deployment were changed for this audit. Resume adapter implementation only when the WebMoon product slug, identity exchange, and entitlement transport/verification contract are released together.
