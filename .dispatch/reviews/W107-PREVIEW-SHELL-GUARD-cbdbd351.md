# W107-PREVIEW-SHELL-GUARD review

- Reviewed at: 2026-11-01 17:15:27 Asia/Bangkok (2026-11-01 10:15:27 UTC)
- Candidate: `cbdbd3514adb4551f1f9b3c2d728f34429a4d752` (verified current root HEAD; READY line in BOARD)
- Scope: regression guard for previously restored cyber preview shell markers.

## Evidence

`git show --stat HEAD` and the exact commit diff show one added file: `app/lib/mascot-preview-cyber-shell.test.mjs`; it does not change `app/mascot/preview.html`. The test resolves the repository root from `app/lib`, reads the served preview HTML, and checks the cyber style value/control, stage ID, and three script paths. The current committed `app/mascot/preview.html` contains those markers. The marker list is regex-escaped, and the test also guards against the old pending-integration placeholder text. READY reports 344/344 tests and a mutation check; not rerun during this read-only review.

## Decision

SCOPED GO for the regression guard at this SHA. The candidate adds useful source-level protection against accidental removal of the wired cyber preview shell. It does not itself restore or alter that shell, prove script execution, validate browser rendering, or establish runtime/deployment status. Runtime/browser remain unverified.

## Next bounded task for K

After confirming no active file claim, identify the seven W91-LIVE-VOLUME-ROOT-INTEG full-suite failures and compare each with the baseline revision. Record exact test names and whether each reproduces on baseline; keep runtime/audio actions out of scope. Then update the W91 acceptance status with evidence.