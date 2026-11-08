# UI-PROJECT-COLLAPSE-PRIMARY-HOTFIX review

- Reviewed at: 2026-11-05 02:12:15 +07:00 (2026-11-04 19:12:15 UTC)
- Candidate: `2de2e63e8d527d27634b46130292a94868898116`
- READY declaration: `BOARD.md` 2026-11-05T01:57:46+07:00.
- Scope requested: primary embedded collapse/expand helper fix and focused test.
- Decision: NO-GO for this commit as a bounded hotfix candidate; resubmit a clean commit containing only the reviewed collapse helper/embed/test changes.

## Evidence

- Commit parent is `cb13f11e65e66aa91d551de7ed1d977d7ab0ac1d`.
- Commit stats: `app/index.html` +9,332 lines, `app/project-strip-ui.js` changed, focused test file changed. `app/index.html` adds a `VABES_HOME_CONSOLE_START` block of roughly 9.3k lines unrelated to the stated collapse hotfix, then also changes the two toggle planners near the end of the file.
- The targeted planner correction is directionally consistent with the previously reviewed boolean-call fix: it accepts either a bare boolean or the former object shape. The added test checks the two-step collapse/expand boolean behavior and the embedded helper signature.
- `git diff --check <parent> <candidate>` reports whitespace issues in the large added `app/index.html` block. No tests were rerun; no runtime/renderer check was made.

## Next bounded action

K: resubmit the hotfix on a base that contains the intended root changes, limited to the two toggle planners, their focused tests, and the generated embedded strip block. Preserve unrelated Home, SIDEBAR-DOCK, and BATCH_UI content by exact-source regeneration/merge. Then submit a newer full SHA. Owner-window live click acceptance remains separate.