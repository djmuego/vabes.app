# CHAT-FILES-COMPOSED-1121 (N26) — review at 12136defff79535525bc498f4cc7ddfbc54e4159 (Lane-S)

Base N19 GO `ab10f23b7275bb02e0d5cd0a83da718ec6b5ca61`. Diff: `app/chats-files-ui.js` (+4/-2) and the evidence reproducer. Worktree `_review-B`, HEAD verified.

| Scope item | Where | Result |
|---|---|---|
| Download disabled until a preview loaded; enabled only on success (covers 403 and any error, not only 404) | chats-files-ui.js:225, :266; the old 404-only disable removed | OK (closes N19 note 1) |
| `forbidden` (403 from the handler, chats-files.mjs:62) has a RU/EN message; no project path leaked | chats-files-ui.js:158 | OK |
| Patch artifact equals the commit | patch SHA256 `00790369…fa5f` matches BOARD; blob at head `42cb6af1…` as claimed | OK |
| Reproducer: composed-mode option, 403 clears content, safe text, retry decodes PNG | chat-files-preview-1121.mjs | OK |
| `/chat-workspace/files.js` route exists in monitor.mjs:1564 | monitor.mjs | OK |

Tests (headless Edge, loopback, temp project): reproducer 6/6 on head. Mutations: removing the initial `disabled = true` fails with `removed file still offers Download`; removing the `forbidden` label fails (timeout waiting for the safe text). Whole app suite in `app\` on Node 24: 1582 tests, 1578 pass, 0 fail, 4 skip = 0 net-new (`.tmp/audit/n26-full.txt`). Worktree restored clean.

Notes (non-blocking):
1. The composed-HTML mode (`candidate` argument) was not run: the exact composed HTML `d48976fa` is not in this repo; only the default fixture mode was run.
2. The whole suite was started before I acquired the machine slot (my omission); it ran alone.

Deferred to the owner: acceptance in the real Chats page; applying the patch to the live board.

VERDICT: GO — CHAT-FILES-COMPOSED-1121 (N26) at 12136defff79535525bc498f4cc7ddfbc54e4159
