# Chat 2 — live WebMoon acceptance (owner-present)

Prepared after green age tests (`account-profile-age.test.mjs` 5/5) and cabinet mocks (`account-overview.test.mjs` 16/16). **No credentials in this document.** Mocks vs live: `CURSOR-CHAT2-WEBMOON-ACCEPTANCE-1120.en.md`.

Probe time: **2026-11-20** · monitor `http://127.0.0.1:7090` · version **7.3.2**.

---

## Prerequisites inventory

| Prerequisite | Status | Notes |
|--------------|--------|--------|
| Loopback monitor up | **Available** | `/api/status` OK |
| Account runtime (`/api/account/me`) | **Available** | Unsigned → `mode: local`, `licenseActivation: false` |
| Local profile + **Возраст** (`ageYears`) | **Available** | Primary `/account/` has field; PATCH tested offline |
| Local email/password sign-in | **Available** | Dev path; not product WebMoon sign-in |
| `owner-emails.json` → capabilities | **Available (dev only)** | Grants `viewOwnerCabinet` / `verifiedOwnerEntitlement` by e-mail list — **not** WM trust boundary |
| `webmoon-license-bridge` default | **Available (stub)** | `license.configured === false` → key UI disabled |
| `POST /api/account/license` | **Available (disabled)** | Returns **503** `webmoon-contract-unavailable` until transport + `verifyEntitlement` wired |
| Entitlement crypto (`app/lib/license/*`) | **Available (offline)** | `verifyEntitlementToken` + test vectors; **not** wired to cabinet `/me` projection |
| N13 overview + owner/key UI | **Missing on live** | Served page is **primary legacy** (no `#overviewPanel`); candidate in `cursor/CABINET-1` @ `35eb8b5` |
| WebMoon device-link APIs | **Missing** | Contract only — `prompts/WM-CONTRACT-vabes-entitlement.en.md`; WM implementation blocked |
| WebMoon sign-in on `/account/` | **Missing** | AUD-24; live page still local password block |
| Live key redemption | **Missing** | No transport to WM |
| Owner role from authenticated WM identity | **Missing** | Needs AUD-23B / entitlement projection |
| Invalid passport → cabinet copy | **Missing live** | Mock `?fixture=error` only; live needs JWS on disk + AUD-23B `entitlement` in API |
| Profile menu «Кабинет» embed | **Missing live** | Patch reviewed; not on primary `index.html` |
| Test WM signing keys / staging URL | **Unknown** | Owner must confirm staging `admin.webmoon.pro` (or equivalent) |

---

## Owner acceptance — three scenarios

Run while signed in to **live** `/account/` (no `?fixture=`). Record pass/fail and **reason class** (UI vs missing endpoint vs config).

### A. Owner without activation key

**Goal:** Verified owner sees cabinet capabilities **without** key controls.

| Step | Pass if |
|------|---------|
| A1 Sign in (current: local account for owner e-mail in `owner-emails.json`) | `GET /api/account/me` → `authenticated: true` |
| A2 Check capabilities | `capabilities.viewOwnerCabinet === true`, `verifiedOwnerEntitlement === true` |
| A3 License UI | No enabled key workflow **or** (after N13 merge) `licenseUi` verified-owner, `#licenseKeyControls` hidden |
| A4 Negative | User not in owner list → no owner panel; key path for ordinary user |

**Live today:** A1–A2 possible via **local dev bootstrap** only. **Product acceptance** needs WM-confirmed owner (prerequisite **missing**).

**URL after N13 merge:** `/account/?fixture=verified-owner` for UI rehearsal only (demo).

### B. User activation with key

**Goal:** Ordinary user can submit a key; WM redeems; cabinet shows new license state.

| Step | Pass if |
|------|---------|
| B1 Sign in as non-owner user | No `verifiedOwnerEntitlement` |
| B2 Key field | Visible when `features.licenseActivation === true` |
| B3 Submit test key | `POST /api/account/license` → 200 + `license.state` in `active` / `trial` / documented reason |
| B4 Reload | `/api/account/me` shows same projection |

**Live today:** B2 **disabled** (`licenseActivation: false`). B3 returns **503**. WM redemption **missing**.

**Rehearsal:** `/account/?fixture=user` (mock only).

### C. Invalid passport (entitlement certificate)

**Goal:** Bad/expired cert → `error` / restricted state; copy **not** “invalid activation key”.

| Step | Pass if |
|------|---------|
| C1 Install known-bad or skewed test JWS (when AUD-23B wires store) | Local verify matches `entitlement-verify` reason |
| C2 Cabinet | Status/detail matches reason (clock, signature, fingerprint) |
| C3 vs offline WebMoon | Unreachable WM ≠ invalid passport (distinct labels) |

**Live today:** No entitlement blob on `/api/account/me`. Use **offline** `app/lib/license/license-core.test.mjs` vectors for crypto; cabinet **invalid passport live** blocked on AUD-23B.

**Rehearsal:** `/account/?fixture=error` (clock-skew mock).

---

## Diagnosis quick reference

| Symptom | Class |
|---------|--------|
| `licenseActivation: false`, license 503 | **Config** — bridge not wired |
| Overview missing on live URL | **Integration** — N13 not merged to primary |
| Owner works only with `owner-emails.json` | **Dev bootstrap** — not WM acceptance |
| Fixture OK, live wrong | Compare `account-overview.mjs` merge + monitor static paths |
| WM API 404 | **Missing WebMoon** |

---

## Ordered unblock for full live matrix

1. Wire `createWebmoonLicenseBridge({ transport, verifyEntitlement })` in monitor (AUD-23B slice).
2. Merge N13 `app/account/*` overview into primary (or serve from accepted worktree).
3. WM staging: device-link + entitlement refresh + optional in-app key endpoint.
4. Replace owner-list `verifiedOwnerEntitlement` with WM-derived capability for production sign-off.
5. Owner-present runs A–C on staging keys/certs (no secrets in BOARD).

Evidence updates: append one BOARD line per owner run with date and L1–L3 outcome only.