# AUD-23 — Entitlement core, device identity, edition gates

Priority: P1 · Block 6 · Findings: L-02, L-03, S-04, S-08 · Depends on: AUD-04 (Node 24) · Strong reviewer required · Global rules: `00-README.en.md` · Design: `docs/audit-2026-11-11/07-cabinet-webmoon-activation.ru.md`

## Context

Canon (do not contradict; quote it in code comments where relevant):
- `plans/owner-profile-activation.en.md`: WebMoon owns authentication, passwords, key issuance, entitlement signing, expiry, revocation and device transfer. Vabes verifies a signed, versioned entitlement in the local trusted process; the renderer receives only a minimal projection (`unactivated`, `trial`, `full`, `expired`, `offline-grace`, `error`).
- `.business/Коммерческая поставка — упаковка, защита и общие библиотеки.md` (decision of 2026-11-03): composite device fingerprint, only its SHA-256 hash leaves the machine; Ed25519-signed certificate; local verification on every start; refresh every few days; offline limit 14–30 days (draft); expiry restricts new paid actions, never destroys data or stops running work.
- `.business/Коммерция — тарифы и бюджет.md`: 5-day Pro trial; Basic (1 project, up to 5 agents, 1 device, 7-day archive); Pro (several projects, 2 devices, 30-day archive, analytics, local Telegram); 12 months of updates.
- `plans/webmoon-vabes-entitlement-gap-1110.en.md`: the WebMoon contract does not exist yet. `app/lib/webmoon-license-bridge.mjs` stays `configured: false` until a trusted transport and `verifyEntitlement` are supplied.

Today the only gate is the developer switch `licenseActive` in owl settings (`owl-brain.mjs:65, 395, 520`; used at `monitor.mjs:1589, 1610`, in the chat API, stack library and the subscription gate). No signature verification, state machine or fixtures exist.

## Goal

Vabes can verify an entitlement offline, derive the licence state deterministically, and answer "is this action allowed in this edition" from one module — all tested with synthetic certificates and without any WebMoon dependency. Enforcement stays off (observe mode) until the owner accepts it.

## Scope

New folder `app/lib/license/`.

1. **Token format** (`entitlement-token.mjs`): compact JWS with `alg: EdDSA`, header `kid`. Payload fields as in the design note (`iss`, `prd`, `eid`, `wid`, `uid`, `did`, `dfp`, `dkt`, `edition`, `basis`, `caps`, `iat`, `refresh_after`, `offline_until`, `trial_until`, `updates_until`, `jti`). Strict parser: size limit 8 KB, base64url only, unknown header parameters rejected, `alg` must equal `EdDSA`, unknown payload fields ignored.
2. **Verification** (`entitlement-verify.mjs`) with `node:crypto` only: signature against a key set `{ kid → Ed25519 public key }` supplied by the caller; `prd === 'vabes'`; `dfp` equals this device's fingerprint hash; `dkt` equals the thumbprint of this device's public key; time checks with a 10-minute skew allowance. Returns a structured result with a reason code, never throws on bad input.
3. **State machine** (`license-state.mjs`), pure reducer: inputs — verified entitlement or failure, now, build date, highest time seen, last refresh result. Output — `{ state, mode: 'full' | 'restricted', edition, caps, reason, updatesUntil, offlineUntil, nextRefreshAt }` with states `unactivated`, `trial`, `full`, `offline-grace`, `expired`, `error`. Rules: trial ends at `trial_until`; a build newer than `updates_until` is restricted with reason `updates-ended`; refresh failure keeps `full` as `offline-grace` until `offline_until`; a clock earlier than the highest time seen by more than 24 hours gives `error` with reason `clock`; any verification failure gives `error` with its reason. Map to the bridge states (`active`, `offline-grace`, `read-only`, `unknown`) in one function.
4. **Device identity** (`device-identity.mjs`): fingerprint hash per the canon (Windows `MachineGuid`, system disk serial, an install salt generated once), SHA-256, never logged; an Ed25519 device key pair generated on first use. Private key and salt are stored encrypted with Windows DPAPI for the current user (through a small PowerShell helper, called asynchronously and cached in memory); on other platforms return `unsupported` for now. Provide `sign(data)` for future device-authenticated requests.
5. **Storage** (`license-store.mjs`): the current entitlement token, highest time seen, last refresh attempt and result under `<owlDir>/license/`, atomic writes; the token is not a secret but is never sent to the renderer.
6. **Gates** (`license-gates.mjs`): `can(action, context)` → `{ allowed, reason, limit }` for `project.create`, `agent.add`, `cycle.start`, `architect.send`, `mcp.host`, `telegram.local`, `analytics.view`, `archive.read` (with `days`), driven only by `mode` and `caps`. Restricted mode follows the table in the design note; viewing, stopping, export, settings and account actions are always allowed.
7. **Observe mode.** Owl setting `license.enforcement`: `off` (default) | `observe` | `enforce`. In `observe`, call sites consult `can()` and write a journal line «было бы запрещено» with action and reason, but allow. Wire the call sites listed in Context plus project creation, agent creation and cycle start. `enforce` is not enabled by this task.
8. **Developer switch.** `licenseActive` keeps today's effect while `license.enforcement` is `off`. In `enforce` it is honoured only when the process was started with `VABES_DEV_LICENSE=1`, and the page then shows a permanent «DEV» mark.
9. **Dev issuer** `tools/license-dev-issuer.mjs`: creates a development key pair under `.tmp/` and signs fixture entitlements for tests and manual checks. The development public key is accepted only when `VABES_DEV_LICENSE=1`; production key set is an empty placeholder until WebMoon publishes keys.
10. **Projection** for the page and `/api/account/me`: `{ state, mode, edition, updatesUntil, offlineUntil, devices?, reason }`.

## Out of scope

Any network call to WebMoon; the account page (AUD-24); payment; installer; obfuscation; changing prices or edition limits.

## Mode

IMPLEMENT in a worktree. No runtime behaviour changes while enforcement is `off`.

## Tests (synthetic keys only)

Fixtures and expected results: valid full; valid trial; trial expired; wrong product; wrong device fingerprint; wrong device key; tampered payload; tampered signature; unknown `kid`; `alg` other than EdDSA; oversize token; offline within limit; offline past limit; refresh says revoked; clock rolled back; build newer than `updates_until`; key rotation with two `kid`s. Gates: each action for Basic, Pro, trial, restricted. Store: atomic write and reload. Device identity: stable hash across calls; private key never appears in logs or return values (assert on a spy logger). Observe mode: denied actions are logged and allowed.

## Acceptance (PASS)

All tests pass; with `license.enforcement = observe` and a dev-issued Basic entitlement the journal shows "would be denied" for creating a second project while the action still succeeds; no secret, key or raw fingerprint appears in logs, status or the projection; existing behaviour with enforcement `off` is unchanged (existing tests green).

## Stop conditions

A requirement here conflicts with a canon document: stop and report the exact sentences. Any step would need a real WebMoon endpoint, a production signing key, or reading existing files under `%LOCALAPPDATA%\Vabes\secrets`.
