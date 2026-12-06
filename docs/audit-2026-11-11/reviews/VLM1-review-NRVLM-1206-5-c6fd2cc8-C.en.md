# VLM1 round 3 — independent review

VERDICT: NO-GO

Review time supplied by owner: 2026-12-06 23:08 (UTC+08:00).
Reviewer: night-codex, NRVLM-1206-5; implementation author: Claude.
Reviewed head: `c6fd2cc8baf2d826a4d2bfb33e2cf68c225ab6da`, branch `claude/night-VLM1-r3`.
Round-3 base: `3b7c4cde380edaaf14b3385373de9b0b4bfc6935`; candidate base: `128f31bd7d89fa09aaac1dc2904eea4efa26d401`.
Review branch: `codex/night-NRVLM-1206-5`, separate worktree `.worktrees/night-NRVLM-1206-5`.

The round-3 diff contains only the four intended files: tracker, tracker tests, planning CLI tests, and the single playback-handler line in `app/index.html`. No dependency or unrelated page change. The implementation branch and runtime were not modified.

## Required fixes and pins

| Requirement from round 2 | Evidence at reviewed head | Result |
|---|---|---|
| B1-new: one timing record per multi-chunk reply | `index.html:21996` guards playing by `turnId`, but `:21995` marks every preparing event; `chats-tts-client.mjs:376` emits preparing for every chunk | OPEN — blocker 1 |
| B2-new: clear turn synchronously before awaiting HTTP | Source `chats-voice-latency.mjs:106` resets before request; embedded `index.html:19162-19170` still awaits request before reset | Source closed, runtime OPEN — blocker 2 |
| S1 / M3: unknown engine maps to auto | `unknown engine name is sent as auto` passes, M3 makes it fail | Closed in source tests |
| S2 / M5: synchronous CLI has no first-output duration | `planning CLI success returns voiceTiming durations without reply text` passes, M5 makes it fail | Closed |
| S3 / M1: next recognition drops all stale marks | `a new recognitionFinal drops every mark of an unfinished turn` passes, M1 makes it fail | Closed |
| Round-1 schema, ring and minimum samples | Store 3/3 and API 3/3, including unknown fields and 413/415; M2 and M4 fail as expected | Retained |

## Blocker 1 — preparing reopens a finished turn

The real TTS sequence for a two-chunk reply is `preparing, preparing, playing, preparing, playing, idle`. The first playing finishes and resets the source tracker. The next preparing calls `mark('ttsRequest')`, whose generic path creates a new turn whenever `turnId` is empty (`chats-voice-latency.mjs:53-56`). Consequently the new playing guard succeeds again and posts a second timing record. Sample counts and medians remain corrupted.

The new implementation test calls a copied playing-only handler twice. It omits the preparing event, so it cannot detect this production sequence. Its page substring assertion does not compensate for the missing event.

Independent reproduction: `node docs/audit-2026-11-11/reviews/VLM1-r3-regression.test.mjs`. The first test uses the actual page callback, actual TTS client, a 600-character synthetic reply split into two chunks, and fake browser speech/HTTP. It observes **2 rows instead of 1**, even using the corrected source tracker. No provider or audio device is used.

FIX 1: keep one measurement lifecycle per voice turn across preparing/playing/error/idle. Later preparing events must not open a fresh timing turn after the first sound. Add a regression running the real callback with the full per-chunk event sequence, including a pending first POST and later-chunk completion/cancellation. Do not rely on a playing-only source-string check.

Acceptance: one voice recognition and a two-chunk reply produce exactly one POST; subsequent chunks cannot create phantom records. The next independent voice recognition still opens and records its own turn.

## Blocker 2 — the browser executes the old tracker

`chatsVoiceLatencyTracker()` gets its factory from `globalThis.VabesChatsHub` (`index.html:21969`). The round-3 tracker change was never propagated into that bundle. At `index.html:19162` the embedded tracker still awaits HTTP, then resets at `:19169`. A playing callback followed by idle during a pending POST therefore sends **2 rows with 1 distinct turnId**.

The independent regression loads the actual `VABES_CHATS_HUB` script in a VM and the actual `getChatsTtsBridge` function. The pending-POST case passes for the source factory and fails for the embedded factory. The existing embed parity test also fails.

FIX 2: propagate the synchronous reset into the embedded tracker under a valid page claim, preserving unrelated bundle content. Add the pending-request regression against the embedded factory, and verify parity or explicitly resolve the scoped drift. A blind full bundle regeneration may bring unrelated changes; inspect the resulting diff.

Acceptance: playing then idle before the POST resolves sends one row from both source and embedded factories. Resolving an earlier POST must not reset a subsequently opened voice turn.

## Executed validation

Node `v24.20.0`; free RAM from owner input: 6.1 GB. Tests executed directly as instructed by the night executor, without `node --test` child-process isolation.

| Command (`node` prefix) | Result |
|---|---|
| `app/lib/chats-voice-latency.test.mjs` | 7 pass / 0 fail |
| `app/lib/voice-latency-store.test.mjs` | 3 pass / 0 fail |
| `app/lib/monitor-voice-latency-api.test.mjs` | 3 pass / 0 fail |
| `app/lib/planning-architect-cli.test.mjs` | 25 pass / 1 fail |
| `--test-name-pattern 'planning CLI success returns voiceTiming' app/lib/planning-architect-cli.test.mjs` | 1 pass / 0 fail |
| `app/lib/index-main-script-parse.test.mjs` | 2 pass / 0 fail |
| `app/lib/chats-hub-embed-parity.test.mjs` | 0 pass / 1 fail |
| `docs/audit-2026-11-11/reviews/VLM1-r3-regression.test.mjs` | 1 pass / 2 fail; the two blockers above |

Focused four-file total: **38 pass / 1 fail**, not 39/39 in this environment. The failure is `probe: Windows LOCALAPPDATA agent.cmd without PATH`, reporting the Cursor route as unconfigured. The same named test fails when the base revision's test file is substituted; its imported planning CLI implementation is unchanged by round 3. This environment-sensitive failure is separate from the two product blockers. Files were restored byte-for-byte after that control run.

Whole app suite and comparison to `rc7-cand-fail.txt`: **not run, no PASS claimed**. The executor documents `spawn EPERM` for the standard isolated runner in this sandbox and prescribes direct file runs; focused direct runs were used. The supplied previous review's whole-suite counts are historical evidence, not a validation of this head. The reviewer/implementer must rerun the whole suite in the supported slot after rework. No full gate, live 50-turn sample, provider calls, merge, push, or runtime apply was performed.

## Mutation checks

Each mutation was applied alone in the review worktree and its original bytes restored in `finally`. The relevant unmutated tests passed first. M5 uses the focused name filter so the unrelated Cursor-probe failure cannot be counted as a mutation kill.

| Mutation | Change | Result and killing test |
|---|---|---|
| M1 | Remove `reset()` at recognitionFinal | RED: stale-mark test; 6 pass / 1 fail |
| M2 | Set median minimum from 5 to 1 | RED: null medians until five samples; 2 pass / 1 fail |
| M3 | Remove unknown-engine allow-list mapping | RED: unknown engine sent as auto; 6 pass / 1 fail |
| M4 | Replace server-only CLI fill with `Object.assign(client, server)` | RED: durations-only tracker test; 6 pass / 1 fail |
| M5 | Sync path `firstOutputAt: null` becomes `firstOutputAt: answerAt` | RED: focused planning voiceTiming test; 0 pass / 1 fail |

Local mutation output: `.tmp/audit/vlm1-M1.txt` through `vlm1-M5.txt`; parity output: `.tmp/audit/vlm1-parity.txt`. `git diff --exit-code -- app` is clean after all probes. Only review artifacts are committed.

The agent-language policy in the owner instructions and root `CLAUDE.md` takes precedence over executor step 7: the review and commit message are English; the owner report is Russian.

VERDICT: NO-GO on `c6fd2cc8baf2d826a4d2bfb33e2cf68c225ab6da`. Rework both blockers before requesting the next independent review.
