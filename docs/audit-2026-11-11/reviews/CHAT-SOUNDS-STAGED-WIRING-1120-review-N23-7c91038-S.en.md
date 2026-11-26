# Review N23 — CHAT-SOUNDS-STAGED-WIRING-1120 at 7c91038 (Lane-S)

Head `7c910388f3e7d5d901db8e96c3ddda7588600f40` on `codex/chat-sounds-1119`, base `828b673fabd54538f5cff287a99c70d0405c4772` (N18 GO). Reviewer worktree `.worktrees\_review-B`, Node 24.20.0, `git rev-parse HEAD` = 7c91038.

| Scope item | Where | Result |
|---|---|---|
| Staged HTML hash pinned before execution | `app/lib/fixtures/chat-sound-staged-integration.mjs:18-19` | OK |
| Speech files pinned to git blobs | same file `:23-27` | OK (sibling checkout `codex-voice-cpu-playback-1` present) |
| Listener singleton, one Document/Window listener, pagehide cleanup | `:61-107`, probe test 4 | OK |
| Source contract absent in staged page (reproduction) | probe test 1 | OK |
| Double playback if legacy sound kept (reproduction) | probe test 2 | OK |
| Mute/volume event, native ownership, speech bridge stop/consume/release | probe tests 3,5,7,8,9 | OK |
| Unbridged speech overlap (reproduction) | probe test 6 | OK |
| Fixture stays test-only, no production wiring | diff: 3 new files only | OK |
| Whole-suite guard `aud-03-event-loop` spawn allowlist | `app/lib/fixtures/chat-sound-staged-integration.mjs:3,26,31` use `execFileSync` | **FAIL — net-new** |

## Tests (own worktree, head checked out)
- Probe `CHAT-SOUNDS-1120-staged-integration.probe.mjs`: 10/10 pass.
- Whole app suite in the machine slot: 1608 tests, 1603 pass, **1 fail**, 4 skip. Control (base 828b673): 0 failures. Failing name: `main-thread spawn guard allowlist is explicit` (`app/lib/aud-03-event-loop.test.mjs:114`): `disallowed sync spawns: app/lib/fixtures/chat-sound-staged-integration.mjs [execFileSync]`. Net-new = 1.

## Blocker
1. The fixture lives under `app/lib/` and uses `execFileSync`, which the AUD-03 guard forbids outside its allowlist. Fix (Lane-K implements): move the git-blob pin reads out of `app/` (e.g. into the evidence probe, or the probe passes pre-read bytes/hashes into the fixture), or replace `execFileSync` with a non-spawn check such as comparing file SHA-256 against pinned constants. Do not edit the guard allowlist for a fixture. Re-run the whole suite: 0 net-new required.

## Notes (not blockers)
- The probe depends on sibling worktrees; it is explicit-only and outside app discovery, as the evidence says. Fine.
- Wiring (publisher, exclusive ordinary delegation, speech bridge, BFCache pageshow) and audio acceptance stay owner-present.

VERDICT: NO-GO at 7c910388f3e7d5d901db8e96c3ddda7588600f40
