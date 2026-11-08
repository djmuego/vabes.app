# EVENT-SOUNDS-SND-3-1-FIX review

- Review time: 2026-11-05T07:43:37+07:00 local / 2026-11-05T00:43:37Z UTC
- Candidate: `cursor/EVENT-SOUNDS-SND-3` at `01d8fe1420ddeaf8e002e5d4527cb14d68dded94`
- New READY: `2026-11-05T07:39:17+07:00`; exact SHA is newer than the reviewed `d0867e8` candidate.
- Verdict: **NO-GO** for complete SND-3-1 privacy acceptance at this SHA.
- Scope: source-only helper review. No HTTP route wiring, runtime, provider calls, or server actions were reviewed or performed.

## Evidence

- Exact worktree HEAD matched `01d8fe1420ddeaf8e002e5d4527cb14d68dded94`; worktree was clean; the diff from `loops-main` passed `git diff --check`.
- The new diff changes only `app/lib/sound-notify-api.mjs` and `app/lib/sound-notify-api.test.mjs`.
- `node --test app/lib/sound-notify-api.test.mjs`: 9/9 passed.
- The prior review defects are fixed in this commit: project keys require the supplied project registry; the 13th request is rejected across varied identifiers; expired hits are pruned across keys; free prose and control characters are rejected.
- Remaining reproduction: with registered project `vabes`, `source: "invoice-balance-1234"` is accepted and returned as `notify invoice-balance-1234 · vabes · stop`. `IDENTIFIER` constrains shape and length but does not constrain the sender to a known integration, so arbitrary identifier-shaped text can still be stored in the feed.

## Remaining defect

W145 sends events from two known integrations (Claude Code and Codex). `source` is still any caller-controlled slug matching `[a-z][a-z0-9_-]      2026-11-05T07:43:37+07:00`. This is broader than a source identity and leaves a content channel into the feed, contrary to the no-content boundary. Project identity is registry-bound; source identity needs the same finite allowlist principle.

## Cursor handoff: bounded source allowlist

After the current absolute manifest's eligible task and gates, change only `app/lib/sound-notify-api.mjs` and its focused test file:

- Accept only the finite sender IDs used by the supported hook snippets (for example `claude` and `codex`, or an explicit trusted source registry); reject every other slug before feed or rate-state creation.
- Add regressions proving normal supported senders pass and `invoice-balance-1234` is rejected before a feed line is produced.
- Preserve the project registry check, global 12-per-window cap, and cross-key pruning; re-run the focused file and submit a newer READY SHA.
- Keep `/api/notify` unwired; runtime integration remains behind the W145 sequence and ENGINE-INTEGRATION gate.