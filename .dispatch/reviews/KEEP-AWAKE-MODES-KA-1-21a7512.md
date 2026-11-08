VERDICT: GO-SEC cursor/KEEP-AWAKE-MODES 21a7512df4063615593c6b531549fb79df552404
# Review KEEP-AWAKE-MODES KA-1 (lane S)
- Scope: app/lib/keep-awake.mjs + test (216 lines, pure; no spawn, no fs, no network).
- npm test 109/109; focused 12/12.
- Mutation: shouldHold off -> return true => "shouldHold: off never holds" fails (11/12); reverted.
- Security checklist: no secrets; no network; no process killed/spawned (argv planner only, array form so no shell injection); flags validated via parseAwakeMode, unknown -> off; parentPid must be finite > 0; hard floor untouched.
- Nits / for KA-2 reviewer: (1) helperScriptPath is only checked non-empty — KA-2 must pin it to the repo's own helper path, not user input; (2) argv uses -ExecutionPolicy Bypass (consistent with project build scripts; fine for a fixed own script); (3) helper must exit when ParentPid dies (KA-2) so no orphan holds the machine awake; (4) detached:false is only a documented option, nothing enforces it.
- Unverified: runtime/helper script (not in this slice).
POST-REVIEW OPUS: re-check KA-2 spawn wiring and helper lifetime.
