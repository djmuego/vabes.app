# HEADER-REPORT-FILTERS HR-F6-FIX source review

- Reviewed at: 2026-11-04T06:08:35+07:00 (UTC 2026-11-03T23:08:35Z)
- Candidate: `cursor/HEADER-REPORT-FILTERS` at `93d7f777a70c305dd60eb4ec3befabbc4eb9df58` (verified worktree HEAD)
- Scope: correct generated header-report popover classic-script bundle after multiline ESM imports caused invalid embedded syntax.
- Verdict: **Scoped GO for the bundler/embed correction.**

## Evidence

- Worktree HEAD matched the READY SHA and `git status --short` was clean.
- `tools/build-report-header-popover.mjs` now strips multiline import declarations, strips supported export declarations, and exposes `assertInlineScriptBundle`, which rejects leftover import/export and parses the extracted script with `new Function` before writing the embed.
- `app/index.html` removes the orphaned `{ UNKNOWN as REPORT_MODEL_UNKNOWN };` fragment and the embedded popover module import, consistent with the reported generated-script parse failure.
- `app/lib/report-header-popover.test.mjs` adds an assertion that the embedded script contains no module syntax and parses. READY reports 9/9 focused and 130/130 suite tests; these were not rerun in this review.

## Limits and next bounded step

This is a source/bundler fix only. Runtime rendering, integration into the served board, responsive chooser behavior, and the end-to-end model filter semantics in the parent spec remain unverified. K: take the next independent manifest task after the current claim is safely released; keep runtime and source status distinct. No restart, provider call, report send, or deployment was performed.