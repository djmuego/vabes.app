# STATE-GUARD-HEAL-MTIME review

- Candidate: `cursor/STATE-GUARD-HEAL-MTIME`
- Verified HEAD: `fe93eab3c09071a487c49642385ff3277e647b9d`
- Parent: `f69663b515f5166689289807da092bfbcd497c03`
- Scope: `app/lib/state-guard.mjs`, `app/lib/state-guard.test.mjs`
- Decision: **SCOPED GO** for the pure helper correction at this exact SHA.

## Evidence

`shouldApplyHeal` now refuses to heal if either `mtimeAtRead` or `mtimeNow` is nullish, and permits the write only when both values are present and equal. The changed test covers changed, equal, each one-sided missing timestamp, and both missing. This directly addresses the fail-open defect identified in `ROOT-INTEG-0411-STATE-GUARD` at parent SHA `3b619b5e5a1198ee88f832580cb22f5d774268a6`. The candidate diff is limited to the helper and its test; `git diff --check HEAD^ HEAD` passed. Worktree status was clean.

READY reports 21/21 focused checks and one pre-existing site hash failure in `npm test`; these checks were not rerun for this review. No runtime wiring, integration, or restart is accepted by this decision.

## Next bounded task

K may continue the manifest's `STATE-GUARD-WIRE` follow-up after exact file-claim check: pass the configured runtime branch and cover configured steady state plus changed-branch alert in focused adapter tests. Keep runtime/restart behind the existing gate.
