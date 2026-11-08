# STATUS-COLOR-TOKEN-SPLIT review

Candidate: `cursor/STATUS-COLOR-TOKEN-SPLIT` at `6421e68eaaa853a153a5c5a276e192644db59911` (verified branch HEAD; clean worktree).

Verdict: **NO-GO for this candidate's handoff scope.** The focused token change itself separates `--status-ok`/`--status-okf` from `--platform-accent`, and maps `--ok` to the green status token. However, the commit is not a bounded token split: `app/index.html` has 13,522 insertions and 211 deletions, including ~12.7k lines of unrelated dashboard/UI content; the full file diff also includes unrelated shell features and older-root material. It additionally adds `app/lib/dashboard-v2-status-tokens.mjs` and `tools/apply-status-color-token-split.py`, neither permitted by the handoff (which allowed only `app/index.html` and focused existing UI test/fixture files).

Evidence: `git show --stat 6421e68`; `git diff HEAD^ HEAD -- app/index.html` (large additions begin at the dashboard-v2 style boundary); `plans/status-color-token-split-for-cursor.en.md` owned-file and narrow-cascade constraints. No tests rerun; READY reports 3/3 focused and npm 100/100, not independently verified. No runtime or visual QA claimed.

Next bounded task for K: rebuild this slice on a current verified base and submit a new READY containing only `app/index.html` plus any necessary focused existing test/fixture. Preserve current root SIDEBAR-DOCK/BATCH_UI and other owner patches by making a narrow token/cascade edit; remove unrelated generated/template content and the unauthorized helper/script. Keep semantic status labels and red error/accent behavior. Source-only until owner-window renderer QA.
