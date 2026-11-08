# STATE-GUARD root integration review

- Reviewed at: 2026-11-04T14:38:40Z (2026-11-04T21:38:40+07:00)
- Candidate: `root-integ/0411`
- Verified HEAD: `3b619b5e5a1198ee88f832580cb22f5d774268a6` (parent `b125b124423e161f92476491fb90cef775552e69`)
- Scope: the four added pure STATE-GUARD modules/tests in the integration commit; no runtime wiring.
- Method: read-only spec and diff review; `git diff --check` passed for the candidate. READY reports 21 focused checks; not rerun.

## Verdict: NO-GO for the helper contract

`app/lib/state-guard.mjs::shouldApplyHeal` returns `true` when either `mtimeAtRead` or `mtimeNow` is null. The spec permits atomic heal only if mtime is unchanged since the read. Missing mtime evidence must therefore skip the write, not authorize it. This is an unsafe fail-open helper contract even though the monitor wiring is not present in this slice.

## Next bounded task for K

In an isolated follow-up, change `shouldApplyHeal` to return true only when both timestamps are present and equal; add focused cases for each missing timestamp and retain changed/equal cases. Keep this as a pure helper/test slice; no monitor wiring, runtime, restart, or broader integration. Submit a new READY SHA for review.

## Limits

No tests were run by this reviewer. The candidate is source-only; runtime behavior and monitor wiring remain unverified.
