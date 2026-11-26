# GROK-PIPER-DEFAULT-1120 (N20) — review by Lane-S, STRONG

Head `5344695208859c25370023c3f153fc807bd8d795` (code `03b45a9446a2f3ed6cd53e8aea03ff5062776802`), base `91f9a95b14bc2dc0b7c747d003b6a4f76283113e`. Author Grok (other vendor). Reviewer worktree `.worktrees/_review-B`, HEAD checked with `git rev-parse` = the head above.

| Scope item | Where | Result |
|---|---|---|
| Local Piper CPU is the default, ElevenLabs only explicit | `tools/voice-cpu-pilot/message-background.test.mjs` "default is local Piper", "ElevenLabs is an explicit backup only" | pass; local 503 never falls back |
| Hidden document no longer stops user-started message audio | `evidence/GROK-PIPER-DEFAULT-1120.index-html.patch` (1 line); `message-background-handoff.mjs` `hiddenStop` -> `backgroundMarker` | pass |
| Stop, supersede, pagehide, navigation still cancel | test "manual Stop", "another message supersedes; pagehide cancels" ; `pagehide` listener kept (`handoff.mjs` `count(next, hide) !== 1`) | pass |
| Live mic/call/dictation teardown untouched | `liveTeardownAnchors` counted before/after (`handoff.mjs`); test "live call/mic teardown stays separate" | pass |
| Transform: idempotent, CRLF-safe, refuses partial/duplicate | `handoff.mjs` `prepareMessageBackgroundPage`; test "transform" | pass; refuses on missing overlay |
| Patch equals transform | I applied the hunk by exact replacement on the pinned preimage (sha256 `8a5b413b…` confirmed) and ran the transform: both give `6411b49db8c1cbe3396c9cbdc66db3b4cea854b7c57bf3f67bc9a70d7dbb33ec` = the expected value in the evidence; patch file sha256 `72d95dbe…` matches | pass |
| No paid call / offline | tests use fake Audio/fetch; paths limited to `/api/tts` | pass |

## Tests (my own worktree, at the head)
- `node --test tools/voice-cpu-pilot/message-background.test.mjs`: 8 tests, 8 pass, 0 skip (the pinned preimage was found, so nothing was skipped).
- Whole app suite in `app\`, Node 24, in the machine slot: 1572 tests, 1568 pass, 0 fail, 4 skip. Control list is empty: 0 net-new. (The head changes no `app/` source.)
- Mutations of `message-background-handoff.mjs`, each reverted by `git checkout`:
  - M1 transform also deletes the `pagehide` cancel: caught (the module's own guard fails the file, 0 pass).
  - M2 transform also deletes a live-teardown anchor: caught (same guard).
  - M3 transform does nothing (hidden stop stays): 3 pass, 5 fail; the defect is detected.
- Not re-run by me: real Edge + real Piper browser runs (author's evidence only; they need the real model and a browser).

## Deferred to the owner / integrator (not blockers)
- Integration of the one-line patch into live `app/index.html` is a separate shared-file step on the pinned composed preimage; the branch's own `app/index.html` does not carry the voice overlay, so the patch applies only to the composed page.
- Real listening on the owner's speakers, real tab switch in the owner's Edge/Vabes shell, Edge sleeping tabs: author states these as unverified; owner-present.

VERDICT: GO at 5344695208859c25370023c3f153fc807bd8d795
