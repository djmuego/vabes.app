# AUD-01 — review 1 (Vabes architect, 2026-11-14)

Branch `cursor/AUD-01`, head `840f46c` (on top of `4ef6f2c`), base `bb91064`. Verdict: **NO-GO, rework on the same branch.** The server-side modules are accepted: failure classes, channel journal, `ok: false` for planning failures, `chatText`, working folder from the project registry, default channel `claude`, client size gate and HTTP parsing.

Rework only the points below. Add a new commit on top (no amend, no force-push), then report again.

## BLOCKER 1 — `app/index.html` carries unrelated UI changes

Rebuilding the `VABES_PROJECT_PLAN_LAUNCH` and `VABES_CHATS_HUB` bundles replaced live UI code with drifted source versions. The diff against the baseline now changes `renderProjectAlertsPanel`, `renderPlanningMessageBlockHTML` (drops `ratable`), `renderPlanningChatsComposeOverflowHTML`, `renderPlanningComposeActionsHTML` (drops the chats voice button), `renderPlanningComposeBarHTML` (drops `leadingTools`) and `renderPlanningPanel` (chat rail, companion, `activeThreadId`, add-agent dialog). None of that belongs to AUD-01. Reconciling the drift is AUD-18. The instruction to rebuild was an error in item 8 of the task file; it is corrected there now.

Fix:

1. In the worktree: `git checkout bb91064e7fc049f3a7dc2c160baad167c2cacc8b -- app/index.html`
2. Do **not** run `tools/build-project-plan-launch.mjs` or `tools/build-chats-hub.mjs`.
3. Re-apply only these four changes with a small Node script that replaces exact strings and asserts the match count:
   - `const PLANNING_DEFAULT_ARCHITECT_CHANNEL = 'codex';` → `'claude'` — exactly 2 matches;
   - in the embedded `planningContextRows`: the line `return boundary >= 0 ? [{ role: 'user', text: compact.summary, contextSummary: true }, ...recent] : recent;` → the two-line version that returns `clipPlanningHistoryRows(rows)` — exactly 1 match;
   - the `requestPlanningOwlChat` block through `tools/build-planning-owl-request.mjs`;
   - `const activeProvider=threadId==='architect'?(selectedProvider||'codex'):selectedProvider;` → `const activeProvider=selectedProvider||undefined;` — exactly 1 match.
4. In `tools/build-planning-owl-request.mjs` use a function replacer, `html.replace(legacy, () => snippet)`: a string replacement interprets `$&`, `$'` and `` $` `` inside the snippet.

Acceptance: `git diff -U0 bb91064 -- app/index.html` has no hunk inside the six functions named above; numstat is roughly +150 / −20.

## BLOCKER 2 — the failure log line never fires in production

`runPlanningArchitectCli` runs inside a worker thread (`runPlanningArchitectCliAsync`), so the failure hook bound in `app/monitor.mjs` lives in another module instance and stays a no-op. Remove both lines added to `app/monitor.mjs` (this task must not change that file) and remove the slog hook from `architect-channel-journal.mjs`. Log in the main thread instead: in `owl-brain.mjs` `chat()`, where the CLI result arrives with `ok: false`, call the brain's existing `log(...)` once: `architect-channel <channel> <class> exit=<code> ms=<ms>`. Add a test with an injected `log`.

## FIX 3 — wording

The limit message says «недельный лимит» for every provider and every limit type. Use «лимит исчерпан» / "usage limit reached" and keep the reset time.

## FIX 4 — BOARD

The READY line went into the worktree copy of `BOARD.md`. Restore that copy (`git checkout -- BOARD.md` inside the worktree; never commit it) and append lines only to `D:\project\vabes.app\BOARD.md` with one atomic append. Sign as `Cursor-A` from now on: lane K has a running loop that resumes the open claims of its own letter.

## FIX 5 — test honesty

Delete the second test in `app/lib/monitor-owl-route-body.test.mjs`: it compares constants with themselves.

## Verification to run and report

On Node 24 (`D:\project\tools\node\node-v24.20.0-win-x64\node.exe`) from the worktree:

- the focused AUD-01 tests and `app/lib/index-main-script-parse.test.mjs`;
- the whole app suite once: `cd app; node --test --test-reporter=tap`. Control run on a clean checkout of the baseline: 1328 tests, 20 failures; their names are in `D:\project\vabes.app\.tmp\audit\probe-app-1114-fail.txt`. Report every failing test that is not in that list.

Report: head SHA, numstat of `app/index.html`, test counts, new failures (if any). State stays source-ready; the architect applies to runtime.
