# Opus post-review W1-4 + W1-6 — 2026-11-01

Lane O (Claude Opus), 2026-11-01T05:40+07. Scope: merged code on `loops-main` — W1-6 `e745960` (merge `7f8cfbc`), W1-4 `549d773` (merge `4d4b726`, tag `loops-W1-4-20261101`). Diffs read in full (`git show` of both commits: 4 new files, 228 lines). Checklist: permissions/bypass, privacy (no cloud calls), secrets, confirmation paths, payments/licensing.

Exposure today: **none at runtime** — `grep` over `app/` finds no caller of `paid-mode.mjs` or `lib/license.mjs`. Both are library-only. No rollback needed; fixes must land **before** either module is wired (G03 gate, installer/licence wiring).

## VERDICT: FIX-NEEDED (both, small)

### W1-4 `app/lib/paid-mode.mjs` — G03 paid-mode / bypass detector

- **F1 (High for its purpose) — real bypass configs are value-based and pass as `safe:true`.** `BYPASS_FIELD` only tests key names with a truthy value. The actual settings of the tools Vabes imports put the bypass in a string value under a neutral key:
  - Claude Code: `{"permissions":{"defaultMode":"bypassPermissions"}}`
  - Codex: `approval_policy: "never"`, `sandbox_mode: "danger-full-access"` (and `sandbox: "danger-full-access"`)
  - CLI flags in strings/arrays: `"--dangerously-skip-permissions"`, `"--dangerously-bypass-approvals-and-sandbox"`, `"--yolo"`, `"--full-auto"`, `"--force"` for cursor-agent (in `args[]`, `cmd`, `command`).
  `walk()` visits array elements but only tests the index key ("0"), never the string value. Fix: also scan string values (and array elements) against a value list: `bypassPermissions`, `danger-full-access`, `never` when the key matches `approval`, and the flag list above (word-boundary match inside command strings). Each hit = `permission-bypass-enabled`, source = path only, value never echoed.
- **F2 (Low) — deep nesting throws outside the fail-closed path.** `inspectCycleConfig` wraps only `JSON.parse`; a pathologically deep config overflows `walk()` and throws. Fix: wrap `detectPaidMode` in the same try/catch → `invalid-config`, or cap depth (e.g. 64).
- Secrets: OK — values never returned/logged (tests assert it); env scan uses names only.

### W1-6 `app/lib/license.mjs` — offline licence verifier

- **F3 (Medium) — machine binding is skipped by omission.** `if (fingerprint) { … }` — a caller that forgets the `fingerprint` option gets `valid:true` for any machine. Fail closed: missing/invalid `fingerprint` → `{valid:false, reason:'fingerprint_required'}`; tests that do not care pass the fixture fingerprint.
- **F4 (Low) — `verifySignature` can throw.** If the shipped key is not Ed25519 (wrong key pasted at release), `crypto.verify(null, …)` throws instead of returning `invalid_signature`. Wrap it in try/catch → `invalid_signature`.
- **F5 (Low) — `issuedAt` in the future is accepted.** Reject `issuedAt > now + 1 day` as `invalid_dates` (same tolerance as the rollback check).
- **N1 (note, not a blocker, for the WebMoon issuer slice W2-*)** — the token carries raw `machineGuid / cpuId / systemDiskSerial / primaryMac`; the payload is readable by anyone holding the file and sent to the WebMoon issuer. Prefer per-component salted hashes (`sha256(licenseId + ':' + component)`) in the payload and compare hashes locally. Decide in the issuer plan; changing it now is optional.
- **N2 (note)** — `read_only` returns `valid:true`; the wiring slice must gate writes on `mode`, not on `valid`. `lastSeenAt` persistence does not exist yet — the clock-rollback check is inert until the wiring slice stores it.
- Crypto: Ed25519 over canonical JSON, placeholder key fails closed (`public_key_unconfigured`, tested). OK. No network, no secrets in code.

## Next step
FIX items appended to the top of lane C (author Codex) on `BOARD.md`: `W1-4-F1` (+F2) and `W1-6-F1` (F3–F5), one branch each from `loops-main`, reviewer Sonnet lane S, VERDICT GO-SEC + POST-REVIEW OPUS again (short). Neither module may be wired before its FIX is in `loops-main`.
