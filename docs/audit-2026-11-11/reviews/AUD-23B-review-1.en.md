# AUD-23B review 1 — Lane-S (STRONG)

Head `4e3673211a383c2fb9ad277b3b0e93d407fc4eec` (`cursor/AUD-23B`), base `1e7ab83a0adea50602ddb43cd58f97e9513c8ca8`. Reviewed in `.worktrees/_review-B`, HEAD verified before running.

## Scope table (items 7, 8, 10 of AUD-23)

| Scope item | Where | Result |
|---|---|---|
| 7 setting `license.enforcement` off/observe/enforce, default off | `app/owl-brain.mjs` DEFAULTS, settings read/write, `normalizeLicenseEnforcement` (`license-observe.mjs:8`) | OK |
| 7 observe: `can()` + journal «было бы запрещено» + allow | `license-observe.mjs` `beforeEntitlementAction` L97-110; `monitor.mjs` `addJournal` wiring | OK for the unit test; no test through monitor |
| 7 call sites: project create, agent add, cycle start, mcp, architect.send, chat | `monitor.mjs` act() `project-create`, `project-cycle-create`, `startLane`, mcp refresh x2; `monitor-chat-api.mjs:164`; `owl-brain.mjs` | wired; stack library only gets `effectiveLicenseActive`, no observe call |
| 8 developer switch: off keeps today's effect; enforce only with `VABES_DEV_LICENSE=1` | `effectiveLicenseActive` L17 | logic OK; **permanent «DEV» mark on the page missing** (only a `licenseDevMark` field in the settings payload, `index.html` untouched) |
| 10 projection for `/api/account/me` | `account-api.mjs` signed-out branch; `monitor.mjs` `accountLicense` | present; see BLOCKER 1 |

## Tests

Whole app suite at the head, inside the machine slot, Node 24: 1575 tests, 1571 pass, 0 fail, 4 skip → 0 net-new vs control (empty list). Task worktree status clean.

Mutations on `license-observe.mjs` (focused test file):
- enforce branch of `effectiveLicenseActive` dropping the `VABES_DEV_LICENSE` check — caught.
- `gateContext` counts forced to 0 — caught.
- removing the `mode === 'off'` early return — **survives** (the off test only counts journal lines; the off path still does store reads and returns a deny).

## BLOCKER 1 — device binding is silently skipped at runtime

`entitlement-verify.mjs:41-46` checks `dfp` / `dkt` only when the caller passes the expected values. `monitor.mjs` calls `createLicenseObserveRuntime` without `deviceFingerprintHash` / `deviceKeyThumbprint`, so every token signed by an accepted key is accepted for any device. `/api/account/me` and the observe gates then report `full`/`trial` for a token issued to another machine. Scope item 2 of AUD-23: «`dfp` equals this device's fingerprint hash». The unit test passes both values, so it cannot catch this.
Fix: when a token is present and the expected device values are not supplied, `resolveRow` must fail closed (verification reason `device-unavailable`, state `error`), or the runtime must obtain the values from `device-identity.mjs` (async, cached). Add a test: token for another device, runtime built without device values → not `full`.

## BLOCKER 2 — `enforce` is reachable and changes live behaviour without its safeguards

The task says `enforce` is not enabled by it, yet `normalizeLicenseEnforcement` accepts it from the settings API. With `enforce` and no `VABES_DEV_LICENSE=1`, `licenseActive` becomes false everywhere (MCP, chat gate, stack library) and the DEV mark of item 8 does not exist. Fix: map `enforce` to `observe` in `normalizeLicenseEnforcement` until the owner accepts enforcement (keep the item-8 function and its test as they are), or implement the DEV mark on the page — the first is the smaller change.

## FIX 1 — one send, two journal lines
`architect.send` is observed in `monitor-chat-api.mjs:164` and again in `owl-brain.mjs` on the CLI/MCP route. Observe once per send. Also fix the indentation of the new line (L164 sits outside the `try` body indent).

## FIX 2 — stack library call site
Context of AUD-23 lists the stack library as a `licenseActive` consumer; it has only the effective flag, no observe call.

## FIX 3 — wiring test
No test runs `act({action:'project-create'})` with a Basic dev token and `observe` and sees the journal line (the PASS criterion of the task). A `vm`/slice test like the neighbouring monitor slice tests is enough. Also assert the off path in the survivor mutation above (no store read, no journal, `allowed:true`).

## Non-blocking
`.tmp-annotate-suite.tap` untracked in the review worktree is not from this branch.

VERDICT Lane-S AUD-23B cursor/AUD-23B 4e3673211a383c2fb9ad277b3b0e93d407fc4eec NO-GO: device binding skipped when monitor passes no device values (BLOCKER 1); enforce reachable without DEV mark (BLOCKER 2); suite 1571 pass / 0 fail, 0 net-new.
