# EVENT-SOUNDS SND-1 primary candidate review

- Reviewed at: 2026-11-05T06:32:27+07:00 (2026-11-04T23:32:27Z; system clock checked).
- Candidate: `cursor/EVENT-SOUNDS-SND-1-PRIMARY` at `1dff6a7f43e352edfa83c58adfa856c94a1d4390`; exact worktree HEAD verified.
- Scope: commit-only primary mirror of the previously reviewed SND-1 source. The committed blobs differ from source GO `5e1624ba081837e824b7b80a0244acfa956538d8` only by UTF-8 BOM prefixes; no behavioral delta. `git diff --check HEAD^ HEAD` is clean.
- Contract: `D:\project\vabes.app\plans\event-sounds-for-cursor.en.md`, SND-1 classes.
- READY evidence: 11/11 focused sound tests and 108/108 npm reported; not independently rerun. No runtime, widget, audio, integration, or restart checks.

## Verdict

**NO-GO for full SND-1 acceptance at this READY SHA.** The spec requires `wrong` for release-gate failure (excluding ENV busy), stand down, and unexpected crash. `classifySoundEvent` only maps `AUTO-STOP` and `guard stopped` to `wrong`. `noteLaneStop` records a stop timestamp for `stand down` and `crash`, but does not return a sound class; those events therefore do not produce `wrong`. Release-gate failures are also not mapped. The focused test file has no cases for these required classes.

This is a source acceptance gap inherited from the copied implementation, not a runtime regression claim. The two BOM bytes do not change that behavior.

## Next bounded task

K: keep the current absolute-manifest priority (`KA-2-FIX` at `D:\project\vabes.app\plans\keep-awake-ka2-child-error-followup-for-cursor.en.md`) after a fresh D: free-space check (at least 15 GB) and exact file-claim check. When SND-1 is next, add explicit wrong classification and focused tests for release-gate failure, stand down, and unexpected crash; preserve ENV/resource-wait silence and existing merge/gap behavior; submit a newer READY SHA. SND-2 and live wiring remain separate; runtime/audio acceptance is unverified.
