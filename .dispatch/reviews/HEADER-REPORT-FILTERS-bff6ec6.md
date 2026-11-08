# HEADER-REPORT-FILTERS HR-F6 review

- Candidate: `cursor/HEADER-REPORT-FILTERS` at `bff6ec6c7584865890c873a227f4a5c2ef9e0501` (verified worktree HEAD).
- Reviewed at: 2026-11-04T00:40:04+07:00 (UTC 2026-11-03T17:40:04Z).
- Verdict: NO-GO for source acceptance at this bff6ec6c7584865890c873a227f4a5c2ef9e0501; runtime remains unverified.

## Finding

`tools/build-report-header-popover.mjs` removes imports only when an entire import declaration is on one line (`/^import .* from .*;\s*\n/gm`). `app/lib/report-header-popover.mjs` and `app/lib/report-header-chooser.mjs` use multiline named imports. The generated `VABES_HEADER_REPORT_POPOVER` block in `app/index.html` therefore contains a raw `import {` at line 4906 inside a classic `<script>`. This is a syntax error, so the inline script does not execute and `globalThis.VabesHeaderReport` is not installed; the later header event handlers cannot render/apply the chooser.

Evidence: candidate `app/index.html` lines 4660-5077, especially raw `import {` at line 4906; generator `tools/build-report-header-popover.mjs` lines 18-22; source imports in `app/lib/report-header-popover.mjs` and `app/lib/report-header-chooser.mjs`.

## Bounded next task for K

Fix the bundling contract so all module imports are removed or bundled safely, regenerate the embedded block from the exact source modules, and add an assertion that the generated inline script parses and contains no top-level `import`/`export`. Rebuild and submit a newer READY bff6ec6c7584865890c873a227f4a5c2ef9e0501. Preserve existing `app/index.html` SIDEBAR-DOCK, BATCH_UI and other current-root changes. Do not restart or claim runtime delivery.

No source edits, tests, server actions, or runtime actions were performed during this review.
