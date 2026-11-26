# N13 CABINET navigation — review 2 (Lane-S), short form

Head `35eb8b56ad9ac7fa22ac9c17b27d9b2087821ae9` (one commit over `1ec33a6`, only `app/account/account-overview.mjs` and its test). Against my NO-GO `CABINET-NAV-review-N13-1ec33a6-S.en.md`. Offline, `.worktrees/_review-B` at the head (`git rev-parse HEAD` checked). Non-STRONG row; two mutations done anyway.

| Blocker of review 1 | Where | Result |
|---|---|---|
| B1 owner copy claims WebMoon source | `account-overview.mjs` COPY ru/en `license_verified_owner` neutral; `license_verified_owner_demo` suffix appended in `buildLicenseUi` only when `demo` (`const demo = Boolean(payload?.demo)`, line 374, passed at the call) | closed |
| B2 test for `signed-out` licenseUi | test `signed-out licenseUi stays empty and inactive` | closed |
| B2 test for missing capabilities | test `authenticated without capabilities keeps activation-key path` (mode `activation-key`, `capabilitiesMissing` = all fields, key input shown) | closed |
| B1 test fixture vs non-fixture | owner fixture asserts demo marker and no «WebMoon»; `verified owner without demo uses neutral copy` asserts no WebMoon/demo | closed |

## Tests and mutations

- Focused `app/account/account-overview.test.mjs`: 15/15.
- M1 (`panelNote = true`, suffix always): 14/15, caught. M2 (`panelNote = false`, suffix never): 14/15, caught. Both reverted; worktree clean.
- Whole app suite inside `app\`, Node 24, machine slot: 886 tests / 854 pass / 32 fail / 0 skip. The failing-name list is identical to the parent's (`diff` empty): 0 net-new. The 32 are the same owl/home layout tests as in review 1; this branch stands on `1ec33a6` (base correction on BOARD), not on the baseline, so the baseline control 1572/0 does not apply. Output `.worktrees/_review-B/.tmp/audit/n13-suite-35eb8b5.txt`.

## Carried forward (not blockers, unchanged from review 1)

Verified-owner path stays fixture-only until the server flag source is reviewed (must derive from authenticated WebMoon identity, not a local e-mail list); shared `app/index.html` integration needs its own file claim; Edge fixture and focus return remain integration-time checks; owner-present gaps: WebMoon sign-in, device-link, entitlement redemption, real management URL, owner provisioning.

VERDICT Lane-S N13 35eb8b56ad9ac7fa22ac9c17b27d9b2087821ae9 GO: B1-B2 of review 1 closed (neutral owner copy with demo-only suffix; signed-out and capabilities-missing licenseUi tests); M1 and M2 caught; focused 15/15; app suite 886 / 854 pass / 32 fail identical to parent = 0 net-new.
