# Review: BATCH-START-SMART-DEFAULTS

- Reviewed at: 2026-11-06T08:26:44+07:00 (2026-11-06 01:26:44 UTC)
- Candidate: `cursor/BATCH-START-SMART-DEFAULTS`
- Verified READY SHA and worktree HEAD: `d27a9545b762d47a90247aa3790bcd7e62432964`
- Candidate worktree was clean; BOARD records K's claim as released.
- Scope: source-only helper review. No root edits, runtime action, restart, provider call, or deploy.

## Verdict

**NO-GO at this SHA** for the remembered-cap helper contract. `batch-start-defaults.mjs` exports one global `BATCH_CAP_STORAGE_KEY = 'batchControls.lastCap'`. The current BATCH_UI already has provider and model filters, and groups models with `modelKey = JSON.stringify([vendor, model])`. The owner spec therefore requires the remembered cap to be isolated by provider/model group; the global key makes different groups overwrite and reuse one another's cap.

## Evidence

- Existing focused test: `node --test app/lib/batch-start-defaults.test.mjs` — 7/7 passed.
- The test asserts the global key string but has no two-group isolation/round-trip case, so it does not cover the contract above.
- Existing `app/index.html` BATCH_UI defines provider/model filtering and a hard-coded `value="30"`; this READY contains only the pure helper/test files and makes no integration/runtime claim.
- Owner spec: `plans/batch-start-smart-defaults-for-cursor.en.md`, “Target behaviour” item 2 and “BATCH-DEFAULTS-1”.

## Next bounded task for K

Add a deterministic remembered-cap key derived from the same provider/model identity used by BATCH_UI. Add focused tests proving group A and group B retain independent values and a value restores for the same group. Preserve fallback 30 for a group with no stored value. Submit a newer clean READY for this helper slice; keep BATCH_UI wiring as a separate integration task after the owning source claim is free.