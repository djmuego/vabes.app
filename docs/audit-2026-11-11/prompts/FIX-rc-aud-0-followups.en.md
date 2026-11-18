# FIX rc-aud-0 follow-ups — three defects found on the live board after the apply

Priority: P1 · Found by the architect on 2026-11-14 21:55 on the live board (candidate B `5d569524`, Node 24.20.0) · Base: the newest BASELINE line on BOARD (`baseline/primary-20261114-2153`) · Global rules: `00-README.en.md`

Live result of the apply, for the record: all 62 files of the candidate are on the live board; `/account/` and `/api/account/me` answer 200; route "Claude CLI" answers with paragraphs kept (14.5 s); route "Codex CLI" fails over and Claude answers with the note «Ответил Claude · Codex: лимит до 17.11 07:15» (21.2 s); route "Авто" is answered by Claude (10.8 s); the health store shows Codex blocked until the reset time; the token route refuses a foreign Host and a cross-site request.

## FIX 1 — prompt text leaks into the failure detail (privacy)

- **Symptom.** After a failed Codex call, `lastFailure.detail` of the provider health holds the tail of the system prompt and of the owner's message, because the CLI echoes the prompt before its error line. The same tail is written to `.tmp/architect-channel.log`, and it is published in `owl.providers` inside `/api/status`. `/api/status` answers without a token (checked: 200 with a foreign Host and no token), so a fragment of the owner's last message is readable by any local program.
- **Rule.** A failure detail never contains prompt or message text.
- **Fix.** In `classifyCliFailure` (`app/lib/architect-cli-errors.mjs`) build `detail` only from diagnostic lines: lines of stderr and stdout that begin with an error marker (`ERROR`, `error:`, `Error:`, `fatal`, `warning`) or, when there is none, the last non-empty line only; cap at 300 characters; mask secrets as today. The public projection of provider health (`owl.providers` in status) carries `class`, `at` and `retryAt` of the last failure and no `detail` at all. The journal keeps the cleaned detail.
- **Tests.** A fixture with a long echoed prompt followed by `ERROR: You've hit your usage limit … try again at Nov 17th, 2026 7:15 AM.` → class `limit`, `retryAt` parsed, `detail` contains the error line and no word of the prompt; the status projection has no `detail` key.

## FIX 2 — the board reports version 7.2.1 instead of 7.3.1

- **Symptom.** `VERSION` is now read from `package.json`, which still says `7.2.1`; before the apply the board showed `7.3.1`. The restart ledger records 7.2.1 too.
- **Fix.** Set `"version"` in `package.json` to `7.3.2` (this release) and add the `CHANGELOG.md` entry for rc-aud-0: architect route repair, fail-over, Node 24 runtime, restart gate, cleanup inventory. Search for another place that still carries a literal version and report it; do not edit page bundles.
- **Test.** A test asserts that the `version` in status equals the `version` of `package.json`; status shows 7.3.2 after the next restart.

## FIX 3 — refresh the control list for the new baseline

Move the control worktree to the new baseline (`git -C .worktrees\_aud-probe checkout --detach 461b97df6321`), run the whole app suite there on Node 24, save the failing names as `D:\project\vabes.app\.tmp\audit\probe-app-2153-fail.txt` and append one BOARD line with the counts. Every later review compares with this list.

## Out of scope

`app/monitor.mjs`, `app/index.html`, launch scripts, the fail-over logic itself.

## Mode

IMPLEMENT in a worktree `cursor-FIX-rc0`, branch `cursor/FIX-rc0`. Files: `app/lib/architect-cli-errors.mjs` and its test, `app/lib/architect-provider-health.mjs` and its test, the status projection in `app/owl-brain.mjs`, `package.json`, `CHANGELOG.md`. Cross-review by the other chat; apply needs one restart.

## Acceptance (PASS)

Tests pass; whole app suite equals the refreshed control list. Owner-present after apply: status shows 7.3.2; after one question on route "Codex CLI", `owl.providers.codex.lastFailure` in `/api/status` has no `detail`, and the newest line of `.tmp/architect-channel.log` contains the error line only.
