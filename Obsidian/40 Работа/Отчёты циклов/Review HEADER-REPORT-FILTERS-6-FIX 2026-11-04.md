VERDICT: GO cursor/HEADER-REPORT-FILTERS 93d7f777a70c305dd60eb4ec3befabbc4eb9df58

# Review HEADER-REPORT-FILTERS-6-FIX (HR-F6-FIX), 2026-11-04

- Scope: fix of architect NO-GO on bff6ec6 (multiline `import {` survived in the classic inline script). Diff bff6ec6..93d7f77: tools/build-report-header-popover.mjs, report-header-popover.test.mjs, app/index.html (regenerated, -9 lines).
- npm test in worktree of exact sha: 130/130 pass.
- Fix: stripModuleSyntax now handles multiline imports and `export {…}`; builder exports embed/extract/assert helpers; assertInlineScriptBundle rejects import/export and runs `new Function(script)` before writing index.html; new test parses the embedded script from index.html.
- Mutation 1: injected a multiline `import { a } from 'x'` into the embedded script in index.html -> popover test fails (8 pass / 1 fail). Reverted.
- Mutation 2: reverted stripper to the old single-line regex -> builder run throws (assert gate), index.html not written. Reverted.
- Worktree left clean.
- Nits (non-blocking): stripModuleSyntax has no direct unit test (only guarded via the assert at build time and the index.html parse test); index.html remains the stale-base snapshot noted in HR-F3 review, so transplant only the popover hunks into the owner's index.html. Runtime unverified.
