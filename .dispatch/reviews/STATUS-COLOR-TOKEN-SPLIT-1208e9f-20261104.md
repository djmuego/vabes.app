# STATUS-COLOR-TOKEN-SPLIT review

Candidate: `cursor/STATUS-COLOR-TOKEN-SPLIT` at `1208e9f24b29f6c8636999535f2a0c9fca08ae59` (verified worktree HEAD; clean; parent `cb13f11e65e66aa91d551de7ed1d977d7ab0ac1d`).

Verdict: **NO-GO for this candidate.** The patch is now bounded to `app/index.html` and `app/lib/dashboard-v2-status-tokens.test.mjs`, and the main dashboard tokens separate green `--status-ok` from burgundy `--platform-accent`. However, `.vow-set .vow-ok` was changed from `var(--ok, #c56b72)` to `var(--platform-accent, #c56b72)`. This selector denotes a successful settings state and must remain green under the implementation contract; the new rule makes it burgundy. The added tests do not cover this semantic selector or the acceptance matrix for down/error, warning/limited, idle and text/icon preservation.

Bounded next task for K: restore `.vow-set .vow-ok` to the green semantic token (`var(--status-ok, #49b588)` or the existing `var(--ok, #49b588)`), keep the settings link on platform accent, and add focused assertions for the success selector plus the existing red/amber/gray representatives and labels/icons. Submit a newer READY SHA. No changes to state behavior or other files are needed.

Evidence: `git show --stat HEAD` and `git diff HEAD^ HEAD -- app/index.html app/lib/dashboard-v2-status-tokens.test.mjs`; parent source shows `.vow-set .vow-ok` used `var(--ok, #c56b72)`, while candidate explicitly maps it to `--platform-accent`. `git diff --check HEAD^ HEAD` passed. READY-reported focused tests were not rerun. No runtime, responsive renderer, or visual QA claim.
