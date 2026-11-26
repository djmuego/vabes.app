# VOICE-CPU-PLAYBACK-1 (N08) - review by Lane-S

Head `3d270c8aea151d3527ec6946ef4e18563616db2d`, base `5f97c9c01271607285f67fd26a45d0251ef41116`. Reviewer worktree `.worktrees/_review-B`, HEAD checked before the runs. Offline: no Python venv, no model, no network used. The real-CPU/real-browser test is skipped without `VABES_PILOT_REAL=1`; the Codex evidence for it (18/18) is read, not reproduced.

## Scope table (ruling 18)

| Scope item | Where | Result |
|---|---|---|
| CPU only, no GPU | `worker.py:43-48` (CPUExecutionProvider, provider list asserted, CUDA_VISIBLE_DEVICES empty also in `engine.mjs:32`) | OK by reading |
| Offline at inference | `worker.py:14-19` audit hook denies sockets/Popen/os.system; setup is the only downloader, `setup.py` behind `--accept-downloads-and-licenses`, hashes checked in setup and in the worker (`worker.py:31-34`) | OK (defence in depth, as stated) |
| Cancel | `client.mjs` cancel/abort/release; `engine.mjs` stop() kills owned child; `server.mjs:36-37` abort on close | OK, tests 3, 4, 5, 9, 12, 13, 17 |
| Zero automatic paid calls | `client.mjs` router: only explicit `provider:'elevenlabs'` and `elevenConfigured()===true`; `auto`/`browser` rejected; local error never reroutes | OK, test 1 |
| Russian sample and measured resource use | `evidence/...-measurements.json` (10 warm runs, RSS, CPU) present; sample WAVs deliberately outside Git | Not verifiable by me; owner listening acceptance stays open (the evidence says so) |
| Integration patch | test 16 applies the hunk to `app/index.html` of the base and runs the speaker button in a VM | OK; shared files untouched |

## Runs at 3d270c8

- Focused `pilot.test.mjs`: 18 tests, 17 pass, 0 fail, 1 skipped (real browser, env-gated).
- App suite in `app\` (machine slot, Node 24): 1572 tests, 1568 pass, 0 fail, 4 skip = 0 net-new vs control (1572 / 0 / 4).
- Mutations (each reverted, tree clean afterwards):

| Mutation | Caught |
|---|---|
| reserve gate removed (`client.mjs`) | yes (test 1) |
| Host check removed (`server.mjs`) | yes (test 15) |
| overlap guard `busy` removed (`engine.mjs`) | yes (test 10) |
| cancel without abort/release (`client.mjs`) | yes (tests 3, 4) |
| **`timingSafeEqual` comparison removed from the token check** | **NO - 17/17 pass** |

## Blocker

1. **The token rule is not proven.** Test 15 only sends tokens of a different length than the real one, so the length check alone satisfies it; with the `timingSafeEqual` comparison deleted, a wrong token of the right length is accepted and no test notices. The code is right; the test does not cover the rule that the endpoint is protected by the per-process token.
   Fix (test only, in `pilot.test.mjs` test 15): add one POST with a header `x-loops-token` of the same length as the real token but different bytes and exact Origin/Host, expect 403 `local-auth` and zero `engine.synthesize` calls. Re-run the mutation above; it must fail.

## Non-blocking notes (no rework needed)

- `worker.py` reports a model/load failure as `type:error`; `engine.mjs` then maps it to `local-synthesis-failed` instead of `local-unavailable` (HTTP result is 503 either way, the UI text is the same generic one).
- The audit hook does not stop native DLL network access or `os.spawn*`; the evidence states this honestly.
- Owner-present: listen to `denis-1/2.wav` and the live message button after the shared-file owner applies the patch; real-browser run with `VABES_PILOT_REAL=1` on the owner machine.

VERDICT Lane-S N08 VOICE-CPU-PLAYBACK-1 3d270c8aea151d3527ec6946ef4e18563616db2d NO-GO: one blocker (token test lets the same-length wrong token pass the mutation); suite 1572/0/4 = 0 net-new, 17/17 focused (1 env-gated skip).
