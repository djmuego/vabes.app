# CHAT-FILES-PREVIEW-1121 (N19) — review at ab10f23b7275bb02e0d5cd0a83da718ec6b5ca61 (Lane-S)

Base `9c06e3bf2b56828e4b022aa78dfa5bbf06a437c9`. Diff: `app/chats-files-ui.js` (+7/-3) and one evidence reproducer. Worktree `_review-B`, HEAD verified.

| Scope item | Where | Result |
|---|---|---|
| Removed file (404 `not-found`) disables Download in the preview header | chats-files-ui.js:267 (`error.message === 'not-found'` matches server `error: 'not-found'`, chats-files.mjs:89/136/140, and the message key at :158) | OK |
| Stale error from a superseded open does not touch the current preview | :266 `sequence !== previewSequence` return before any write | OK (previous behaviour kept, now also guards the disable) |
| `previewHeader` return-shape change has no other caller | grep: single caller `openFile` | OK |
| Other files stay openable; no preview content for the removed file | reproducer last block | OK |
| TXT/MD/PNG/binary open and reopen, Download enabled | reproducer loop | OK |

Tests: reproducer (headless Chromium on loopback, temp project) on the head: 5/5 pass. Same reproducer with the base `chats-files-ui.js` swapped in: fails with `removed file still offers Download` — so the check pins the fix. Whole app suite in `app\` on Node 24: 1582 tests, 1578 pass, 0 fail, 4 skip = 0 net-new (output `.tmp/audit/n19-full.txt` in `_review-B`). Worktree restored clean.

Notes (non-blocking):
1. Other non-404 errors (403 `invalid-path`, `file-error`) leave Download enabled; acceptable, a retry may succeed.
2. The stale-sequence guard is not pinned by the reproducer; it is a race-only path.

Deferred to the owner: acceptance in the real chat page; the later composition work on `codex/project-materials-viewer-1120` (head after this one) is not reviewed here.

VERDICT: GO — CHAT-FILES-PREVIEW-1121 (N19) at ab10f23b7275bb02e0d5cd0a83da718ec6b5ca61
