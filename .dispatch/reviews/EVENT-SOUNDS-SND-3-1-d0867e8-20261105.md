# EVENT-SOUNDS-SND-3-1 review

- Review time: 2026-11-05T07:36:08+07:00 local / 2026-11-05T00:36:08Z UTC
- Candidate: `cursor/EVENT-SOUNDS-SND-3` at `d0867e8f5022080ccac6bec2439ba93e997d8101`
- Queue state at selection: `awaiting-review`
- Verdict: **NO-GO** for the pure SND-3 request helper at this SHA.
- Scope: source-only helper review. No HTTP route wiring, runtime, provider calls, or server actions were reviewed or performed.

## Evidence

- Exact worktree HEAD matched the queued SHA; worktree was clean.
- The READY commit adds only `app/lib/sound-notify-api.mjs` and `app/lib/sound-notify-api.test.mjs`; `git diff --check loops-main...HEAD` was clean.
- `node --test app/lib/sound-notify-api.test.mjs`: 7/7 passed.
- Independent reproduction: `source: "customer asks to reset invoice to account 12345"` is accepted and copied verbatim into the returned feed line. The keyword blacklist does not guarantee that the feed contains identifiers only.
- Independent rate-limit reproduction: 13 requests in the same window with unique project identifiers were all accepted despite `maxPerWindow: 12`; state retains one hit for each distinct key.

## Defects

1. `source` and `project` accept arbitrary strings (up to 64 characters) and are emitted in the feed. The forbidden-word regex is not a content boundary; ordinary free text, and newline/control characters, can be stored or spoof additional feed lines. This violates W145's requirement that prompt/response content is never stored or logged.
2. Rate limiting is keyed by caller-controlled `source|project|eventType`. Rotating project/source values bypasses the stated burst cap, and expired hits for other keys are never pruned, so the state can grow without bound.

## Cursor handoff: bounded SND-3-1 rework

After K releases its current claim and the current manifest permits the W145 continuation, change only `app/lib/sound-notify-api.mjs` and its focused test file:

- Accept only bounded, documented identifiers for source, project, and event type; reject CR, LF, other controls, arbitrary prose, extra keys, and oversized values. Prefer the existing project registry for project identity rather than accepting caller-defined names.
- Keep feed output identifier-only and line-safe; prove a free-text value and a newline-injection value are rejected before feed creation.
- Make request volume bounded across varied identifiers (or define and enforce a bounded per-source policy plus a global ceiling); prune expired state across all keys. Test the 12/13 boundary while varying project/source, and verify expired entries do not accumulate.
- Re-run the focused test file and submit a newer READY SHA. Do not wire `POST /api/notify` into `app/monitor.mjs`; live integration remains behind the W145 sequence and ENGINE-INTEGRATION gate.

The SND-3 handoff is not K's immediate task. BOARD records `LOOP-GUARD-V2-8` released at 07:33:53+07 with a newer READY SHA `929bfc7df30de39fc01366230fce4b33fa3e8fed`; reconcile that READY against the queue for C's next pass. K follows the current absolute manifest's next eligible task and its fresh disk/file-claim gates before this W145 rework.