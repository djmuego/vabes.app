# HEADER-REPORT-FILTERS HR-F6-FIX review

- Reviewed candidate: `cursor/HEADER-REPORT-FILTERS` at `93d7f777a70c305dd60eb4ec3befabbc4eb9df58`.
- Verdict: SCOPED GO for fixing the generated classic inline script parse failure; runtime remains unverified.
- Evidence: the prior build stripped only single-line imports, leaving the multiline `import { ... } from ...` in the embedded script. This commit strips multiline ESM import declarations and the regenerated `app/index.html` removes the residual import syntax. The builder now extracts and checks the embedded script for import/export and JavaScript parse errors before writing. The regression test exercises the actual embedded block.
- Verification: `node --test app/lib/report-header-popover.test.mjs` passed 9/9; `git diff HEAD^ HEAD --check` passed; worktree was clean at review.
- Scope: static/source review only. No UI runtime, server, deployment, or full-suite claim.
- Follow-up: K may proceed to the next manifest slice for HEADER-REPORT-FILTERS after checking the shared-file claim; keep the report and runtime status separate. Do not claim filter delivery complete until the remaining acceptance criteria (including narrow-screen/keyboard and real runtime behavior) are verified.
- Reviewed at 2026-11-04 00:48:35 +07:00 (2026-11-03 17:48:35 UTC).