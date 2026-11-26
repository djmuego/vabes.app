# Cursor Chat 2 — WebMoon acceptance checklist (cabinet N13)

**Source handoff:** `plans/project-page-simple-sections-for-cursor.en.md` (Chat 2).  
**Reviewed page-only candidate:** `cursor/CABINET-OVERVIEW-1` @ `35eb8b56ad9ac7fa22ac9c17b27d9b2087821ae9` (GO Lane-S).  
**Scope here:** mocked proof + owner-present live matrix. No credentials in reports. Shared project navigation stays read-only for this chat.

Terminology: **passport** = WebMoon **signed entitlement certificate** (JWS), not the planning conversation passport.

---

## 1. Mocked checks (run now, no WebMoon)

**Command (worktree with overview):**

```powershell
cd D:\project\vabes.app\.worktrees\cursor-CABINET-1
$node = & D:\project\vabes.app\launch\resolve-node.ps1 -Root D:\project\vabes.app
& $node --test app/account/account-overview.test.mjs
```

**Expected:** 15/15 pass (re-run 2026-11-20).

### A. Confirmed owner — no activation key

| Check | Fixture / test | What it proves |
|--------|----------------|----------------|
| Owner panel only via `capabilities` | `owner` fixture test | `showOwnerCabinet`, demo banner, management link disabled in demo |
| No key UI | `owner`, `verified-owner` | `licenseUi.mode === 'verified-owner'`, `showKeyInput === false` |
| Copy honesty | `owner` fixture | Demo suffix only; no fake “live WebMoon confirmed” in demo |
| Non-demo neutral copy | `verified owner without demo uses neutral copy` | No `(demo)` / no “WebMoon” in panel note when `demo: false` |
| Browser spot-check | `/account/?fixture=verified-owner` | `#licenseKeyControls` hidden; owner block visible |

**Does not prove:** WebMoon issued owner role, device link, or entitlement without key on a real account.

### B. Ordinary user — activation key path

| Check | Fixture / test | What it proves |
|--------|----------------|----------------|
| No owner cabinet | `user` fixture | `showOwnerCabinet === false`, `owner === null` |
| Key workflow visible | `user` fixture | `licenseUi.mode === 'activation-key'`, `showKeyInput === true`, note mentions key |
| Missing server capabilities | `authenticated without capabilities` | Still `activation-key`; `capabilitiesMissing` lists all required fields; key path shown |
| Browser spot-check | `/account/?fixture=user` | Key block copy present; no owner panel |

**Does not prove:** `POST` key redemption, WebMoon API success/failure, or key never stored in browser (runtime/AUD-23B).

### C. Expired or invalid passport (entitlement certificate)

| Scenario | Fixture | Mocked signal | What UI proves |
|----------|---------|---------------|----------------|
| **Expired** entitlement | `?fixture=expired` | `entitlement.state: expired`, `reason: updates-ended` | Distinct expired status label; demo banner; not “active licence” |
| **Invalid / error** passport (canonical `error` state) | `?fixture=error` | `entitlement.state: error`, `reason: clock-skew` | Error status distinct from offline; clock-related detail (not “invalid key”) |
| Licence vs unreachable WebMoon | `error` fixture + copy keys | `license.reason: webmoon-unavailable` vs `entitlement.state: error` | UI can show **device/cert problem** separately from **reachability** (copy: unreachable ≠ invalid key) |
| Regression | `offline and error states use distinct labels` | — | Labels do not collapse |

**Mock gap (recorded):** no fixture named `invalid-signature` / `invalid-passport` yet — only `error` with `clock-skew`. Add a pure projection test when AUD-23B publishes reason codes for bad signature / fingerprint mismatch (`07-cabinet-webmoon-activation.ru.md` §3–4).

**Does not prove:** Local Ed25519 verification, cert refresh, or WebMoon returning those reason codes on the wire.

### D. Back to the same project (navigation)

| Check | Owner | What fixtures prove |
|--------|--------|------------------------|
| Page-only cabinet | N/A | Overview fixtures do **not** cover dashboard embed or project context |
| Isolated nav patch | Owner-present | `.tmp/vabes-cabinet-nav-1119/cabinet-nav.patch` — dialog embed, Back, Escape, focus restore, route unchanged (Edge evidence in `VABES-PROFILE-MENU-LOOP-1120` review) |

**Does not prove:** After live apply, same **project** id/filter in header when returning from embedded cabinet (needs owner run from project interior + profile menu).

---

## 2. Distinguish: missing WebMoon vs failing UI

Use this when owner reports “cabinet broken”.

| Observation | Likely class | Follow-up |
|-------------|--------------|-----------|
| `GET /api/account/me` 503 / `account-unavailable` | Runtime not loaded or monitor error | Monitor logs; not a page-only defect |
| `license.reason` / `entitlement.reason` = `webmoon-contract-unavailable`, `aud-23b-pending` | **Missing contract/projection** (expected until AUD-23B) | UI should show honest placeholder (test: `live me stub from AUD-23B pending`) |
| `features.licenseActivation === false` | WebMoon bridge not configured | Key actions disabled; copy “after WebMoon is configured” — not a renderer bug |
| Fixture URL works; live `/account/` without fixture looks wrong | **Integration gap** (primary lacks overview merge) or stale deploy | Compare primary vs `cursor-CABINET-1` |
| Fixture URL wrong mode (owner sees key) with **known-good** mocked payload | **UI regression** | Re-run 15/15; file bug in `account-overview.mjs` / `account.js` |
| Network 404 on `admin.webmoon.pro` device-link / entitlement endpoints | **Missing WebMoon endpoints** | WM contract §5; do not blame cabinet CSS |
| HTTP 200 from WebMoon but Vabes stays `unknown` | Bridge/projection bug (AUD-23B owner) | Capture response shape vs contract; UI may be correct |

---

## 3. Owner-present live WebMoon matrix (not done in Chat 2 mocks)

Run only with owner session; **do not paste keys/passwords/tokens into BOARD or chat**.

| # | Action | Pass criterion | Out of mock scope |
|---|--------|----------------|-------------------|
| L1 | Sign in via WebMoon (not local-only password as product path) | Session at boundary; capabilities from trusted identity | Local `owner-emails.json` is dev bootstrap only |
| L2 | Verified **owner** opens cabinet | No activation key prompt; owner section if role confirmed | `verifiedOwnerEntitlement` from server, not fixture query |
| L3 | **User** activates with key | Key redeemed in WebMoon flow; cabinet shows updated entitlement state | `POST /api/account/license` + WM redemption |
| L4 | **Expired** cert / updates ended | Restricted mode; copy matches projection; data not destroyed | Real cert dates |
| L5 | **Invalid passport** (bad signature, fingerprint, clock) | `error` state; message ≠ “invalid key”; offers reconnect/update | Crypto verification path |
| L6 | WebMoon down | `offline` / unavailable copy; not confused with invalid key | Live network |
| L7 | Open cabinet from profile menu → **Back** | Same project module/tab context as before open | Shared `index.html` integration |
| L8 | Direct `/account/` still works | Standalone route unchanged | — |

---

## 4. Summary for BOARD / owner

| Topic | Fixture/mock proves | Needs live WebMoon |
|-------|---------------------|--------------------|
| Owner without key (UI) | Yes — `owner` / `verified-owner`, 15/15 | Role + entitlement source |
| User key path (UI) | Yes — `user`, capabilities-missing tests | Redemption API |
| Expired passport (UI) | Yes — `expired` fixture | Real cert expiry |
| Invalid passport (UI) | Partial — `error` (clock-skew only) | Signature/fingerprint cases + reason codes |
| Back to same project | No — nav patch review only | Owner UI acceptance |
| Endpoint missing vs UI bug | Diagnosis table above | Network + API inventory |

**Reviewer refs:** `reviews/CABINET-NAV-review-N13-35eb8b5-S.en.md`, `07-cabinet-webmoon-activation.ru.md`, `MANUAL-TERMINAL-CABINET-1119.en.md` (runtime held separate from page-only GO).

---

## 5. Optional profile age (Chat 2 continuation)

**Split:** page UI in `app/account/*` (cabinet worktree + primary); persistence in `app/lib/account-profile*.mjs` (primary runtime, BOARD `ACCOUNT-AGE-PROFILE`).

| Layer | What | Live requirement |
|-------|------|-------------------|
| Cabinet UI | Field **«Возраст»** on signed-in `#profileForm` only; 1–120 or empty; client `parseOptionalAgeYears` | Worktree `cursor-CABINET-1` + primary `app/account/` |
| API | `PATCH /api/account/profile` `{ ageYears: number \| null }` | Primary monitor with profile store migration `age_years` |
| Independence | Sign-in, WebMoon key, owner `capabilities` unchanged | — |
| Tests | `app/lib/account-profile-age.test.mjs` 5/5 | Not part of overview 15/15 |

**Fixture note:** overview mocks do not set `profile.ageYears`; age is not shown on overview cards until a follow-up projection line is added. Demos `/account/?fixture=*` keep license paths unchanged.

**Merge order for owner:** review N13 page-only chain, then apply runtime age backend (already on primary) before expecting save/reload in browser.