# N13 CABINET navigation and owner licence path — review (Lane-S)

Head: `1ec33a6cf8ba9d9189a6a088c99ce3d740e742c9` (page-only, parent `e79606d`). Navigation patch: `.tmp/vabes-cabinet-nav-1119/cabinet-nav.patch`. Offline, review worktree `.worktrees/_review-B` at the head (checked with `git rev-parse HEAD`). Non-STRONG row.

## Scope table (ruling 18)

| Scope item | Where | Result |
|---|---|---|
| «Кабинет» entry in the header profile menu, owner-profile entry kept | patch: `renderHeaderProfilePop` adds `data-profile-action="cabinet"` next to `profile`; click handler `else if(act==='cabinet')` | OK by reading; both actions stay |
| Open cabinet inside the Vabes window, Back/close returns, direct `/account/` works | patch: `<dialog id="headerCabinet">` + same-origin iframe, `form method=dialog` Back, Escape forwarded from iframe, focus restored to `headerProfileBtn`; dashboard view is not switched | OK by reading. `app/lib/account-node-handler.mjs:18` serves `/account/` with `frame-ancestors 'self'`, so same-origin embedding is allowed; direct route unchanged |
| Patch applies to the current primary | `git apply --check` on a copy of primary `app/index.html` (in `.tmp/audit/n13/`) | exit 0 |
| Verified owner has no key prompt, ordinary user keeps activation-key flow | `account-overview.mjs` `buildLicenseUi` (`verified-owner` / `activation-key` / `signed-out`), `account.js:142 applyLicenseUi` | Logic correct for the three states; fixture tests cover owner, `verified-owner` alias, user |
| Authorization stays server-side, renderer only consumes a capability | `pickCapabilities`: `verifiedOwnerEntitlement === true` only, default false | OK |
| Signed-out and ordinary users get no owner-only controls | tests `ordinary user…`, `signed-out…` | OK |
| First slice UI-only, no sign-in/redemption added | diff touches only `app/account/*`, one evidence file | OK |

## Tests

- Focused `app/account/account-overview.test.mjs`: 12/12 at the head.
- Whole app suite inside `app\` on Node 24, in the machine slot: head 883 tests / 851 pass / 32 fail; parent `1ec33a6~1` 882 / 850 / 32 fail. The two failing-name lists are identical (`diff` empty): **0 net-new, +1 passing test**. The control 1572/0 of the baseline cannot be reproduced here because this branch does not stand on the baseline `5f97c9c` (the 32 are owl/home layout tests absent from the account area). Output files: `.worktrees/_review-B/.tmp/audit/n13-suite*.txt`.
- I did not run the Edge fixture; the author's browser claims (Escape from inside the iframe, 1440/768) are not independently verified. They stay an integration-time check.

## Blockers (NO-GO)

1. **False source claim in the owner copy.** `COPY.ru/en.license_verified_owner` says «Доступ подтверждён через WebMoon для владельца… (демо)» / «Owner access confirmed via WebMoon … (demo)». It is rendered for every `verifiedOwnerEntitlement` payload, not only for fixtures. The production server that is meant to supply that flag (`app/lib/account-owner-config.mjs`, untracked in the primary, not part of this head) sets it from a **local `owner-emails.json` match**, not from a WebMoon identity or entitlement. So a real owner would read "confirmed via WebMoon (demo)" while neither is true. This breaks the task's own rule that mock states never masquerade as live and live states are not described by their fixture wording.
   Fix: make the owner note source-neutral («Доступ владельца подтверждён. Ввод ключа активации не требуется.» / "Owner access confirmed. No activation key required."), and show the «(демо)» / "(demo)" suffix only when `view.demo` is true. Add one test: fixture owner → note contains demo marker; same payload without the fixture marker → no demo marker and no "WebMoon".
2. **No test for the `signed-out` branch of `licenseUi`** and none that the key controls stay hidden for `verifiedOwnerEntitlement` while `features.licenseActivation` is true and the capability is only partly present (`capabilities` missing → mode must be `activation-key`, `capabilitiesMissing` set). Add both as pure-function cases (cheap, same file).

## Notes for the integration step (not blockers)

- This head's `app/lib/account-api.mjs` returns **no `capabilities`** at all; the flag arrives only from the untracked primary server files. The verified-owner path is therefore fixture-only until those files are reviewed and landed; the owner path must then be derived from authenticated WebMoon identity per the contract, not from a local e-mail list (`account-owner-config.mjs`: local sign-up e-mail equal to a listed address is enough; the sign-in is still local e-mail/password).
- The local email/password form on `/account/` stays live (already listed as a held gap); nothing here adds a WebMoon sign-in action. The owner-present gap list: WebMoon sign-in, device-link, entitlement redemption, real `webMoonManagementUrl`, owner provisioning.
- Patch: the iframe keeps its state after Back (no reload on reopen), and `load` handler removes the cabinet's own top bar only when `pathname==='/account/'`; acceptable, but re-verify focus return when the profile menu is closed by the same click.
- Shared `app/index.html` integration needs its own file claim.

VERDICT Lane-S N13 1ec33a6cf8ba9d9189a6a088c99ce3d740e742c9 NO-GO: owner copy claims "confirmed via WebMoon (demo)" for any server-supplied flag while the only server source is a local owner-email list; neutral copy + demo-only suffix + two pure tests; navigation patch itself applies and reads correct.
