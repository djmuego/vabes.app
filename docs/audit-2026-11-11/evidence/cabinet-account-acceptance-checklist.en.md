# Cabinet / account acceptance checklist — Cursor Chat 2

**Scope:** `plans/project-page-simple-sections-for-cursor.en.md` L159; `plans/vabes-cursor-cabinet-start.en.md`.  
**Page-only candidate (Lane-S GO):** N13 @ `35eb8b56ad9ac7fa22ac9c17b27d9b2087821ae9` (parent `1ec33a6cf8ba9d9189a6a088c99ce3d740e742c9`).  
**Worktree:** `.worktrees/cursor-CABINET-1` (overview + aligned age UI).  
**Related evidence:** `CURSOR-CHAT2-WEBMOON-ACCEPTANCE-1120.en.md`, `CURSOR-CHAT2-WEBMOON-LIVE-ACCEPTANCE-1120.en.md`.  
**Re-run:** 2026-11-20 — no credentials; read-only audit; no apply.

**Terminology:** **passport** = WebMoon signed **entitlement certificate** (JWS), not an activation-key string.

---

## Reproduce (local)

```powershell
cd D:\project\vabes.app
$node = & .\launch\resolve-node.ps1 -Root .
& $node --test .worktrees\cursor-CABINET-1\app\account\account-overview.test.mjs   # 16/16
& $node --test app\lib\account-profile-age.test.mjs                              # 5/5
& $node --test app\lib\account-auth.test.mjs                                     # 6/6
```

Browser rehearsals (mock payloads only): `http://127.0.0.1:7090/account/?fixture=verified-owner|user|error|expired` (N13 overview must be served — primary legacy page until merge).

---

## Checklist

| # | Check | PASS locally (fixture / test) | Requires live WebMoon owner session |
|---|--------|------------------------------|-------------------------------------|
| 1 | **Open cabinet inside Vabes** (profile menu «Кабинет», same-window embed, Back/Escape, direct `/account/` unchanged) | **Partial** — nav patch `.tmp/vabes-cabinet-nav-1119/cabinet-nav.patch`: `git apply --check` on primary `app/index.html` PASS (`CABINET-NAV-review-N13-1ec33a6-S.en.md`); `frame-ancestors 'self'` on `/account/` (`account-node-handler.mjs`); Edge fixture claims in `vabes-cursor-cabinet-start.en.md` + `VABES-PROFILE-MENU-LOOP-1120.en.md` (codex-project-interior worktree). Patch **not** on primary `index.html`. | Apply shared-page claim; owner opens cabinet from profile menu from a real project; Back restores same module/filter; iframe + focus at 1440/768 after N13 merge on served `/account/`. |
| 2 | **Owner sign-in without activation key** | **PASS (UI/projection mocks)** — `account-overview.test.mjs` 16/16 @ worktree: `owner` + `verified-owner` → `licenseUi.mode === 'verified-owner'`, `showKeyInput === false`, owner panel via `capabilities.verifiedOwnerEntitlement` only (`reviews/CABINET-NAV-review-N13-35eb8b5-S.en.md` GO). Rehearsal: `?fixture=verified-owner`. | Trusted WebMoon sign-in (not dev `owner-emails.json`); `verifiedOwnerEntitlement` from WM identity/entitlement on `GET /api/account/me`; no key prompt in production path (`CURSOR-CHAT2-WEBMOON-LIVE-ACCEPTANCE-1120.en.md` scenario A). |
| 3 | **User activation with key** | **PASS (UI path only)** — `user` fixture: `activation-key` mode, `showKeyInput === true`, no owner cabinet; `authenticated without capabilities` keeps key path + `capabilitiesMissing` (`35eb8b5` review). Rehearsal: `?fixture=user`. Runtime: `account-auth.test.mjs` 6/6 — bridge stays unknown without configured verification adapter. | `features.licenseActivation === true`; `POST /api/account/license` → WM redemption; reload shows updated entitlement (`LIVE-ACCEPTANCE` scenario B). Today: bridge stub → 503 `webmoon-contract-unavailable`. |
| 4 | **Invalid passport handling** | **PASS (mock + crypto offline)** — `error fixture represents invalid entitlement passport not a bad activation key`; `entitlement.state: error`, `reason: clock-skew` (not “invalid key”); distinct from `offline` labels test. Supplementary: `app/lib/license/license-core.test.mjs` vectors (`invalid-signature`, `unknown-kid`, fingerprint mismatch) — **not** wired to cabinet `/me` yet. Rehearsal: `?fixture=error`. | AUD-23B entitlement on `/api/account/me`; live bad/expired JWS; copy ≠ activation-key failure; WM unreachable ≠ invalid passport (`LIVE-ACCEPTANCE` scenario C). |
| 5 | **Save / clear optional age («Возраст»)** | **PASS (primary runtime)** — `app/lib/account-profile-age.test.mjs` 5/5: validate 1–120, clear `null`, reject `0`, PATCH + `GET /me` round-trip; legacy row without `ageYears`. Primary `app/account/*` field on signed-in `#profileForm` (`BOARD` ACCOUNT-AGE-PROFILE); edits disabled under `?fixture=` by design. | Optional owner browser check on live `/account/` (no fixture) after monitor reload; independent of WM key/owner capabilities. |

---

## Reviewer and navigation refs

| Artifact | Role |
|----------|------|
| `reviews/CABINET-NAV-review-N13-1ec33a6-S.en.md` | Page-only NO-GO (copy); nav patch read OK @ `1ec33a6` |
| `reviews/CABINET-NAV-review-N13-35eb8b5-S.en.md` | Lane-S GO @ `35eb8b5`; 15/15 → 16/16 with invalid-passport regression |
| `reviews/MANUAL-TERMINAL-CABINET-1119.en.md` | Runtime held separate from page-only |
| `07-cabinet-webmoon-activation.ru.md` | WM contract gaps |
| `.tmp/vabes-cabinet-nav-1119/cabinet-nav.patch` | In-app embed candidate (unapplied) |

---

## Diagnosis (missing WM vs UI bug)

See §2 in `CURSOR-CHAT2-WEBMOON-ACCEPTANCE-1120.en.md`. If fixture URL passes and live `/account/` without query fails, treat as **N13 not merged on primary** or stale monitor static paths, not a renderer-only defect.

---

## Owner-present live matrix (summary)

Full steps: `CURSOR-CHAT2-WEBMOON-LIVE-ACCEPTANCE-1120.en.md`. Record outcomes on BOARD with scenario id (A/B/C) only — **no secrets**.

| Live step | Tied to checklist # |
|-----------|---------------------|
| A Owner without key | 2 |
| B Key activation | 3 |
| C Invalid passport | 4 |
| L7 Menu embed → Back (same project) | 1 |
| L8 Direct `/account/` | 1 |

---

## Acceptance verdict (documentation)

| Layer | Status |
|-------|--------|
| Fixture/tests for cabinet account surface (Chat 2 resume) | **READY** — checks 2–5 local PASS; check 1 patch reviewed, embed **not** integrated |
| Product WebMoon acceptance | **BLOCKED** — prerequisites in `CURSOR-CHAT2-WEBMOON-LIVE-ACCEPTANCE-1120.en.md` |
| Apply / monitor restart | **Not authorized** in this pass |