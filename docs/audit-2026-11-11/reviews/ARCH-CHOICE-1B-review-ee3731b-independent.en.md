# ARCH-CHOICE-1B C1B — independent STRONG re-review

**VERDICT: NO-GO** for exact READY `ee3731b822cecab48fa3a759bfd8990eee3438e3` (`cursor/ARCH-CHOICE-1B`), rework of `805909ddc5e63bec02132c455370c8af495fe7f1`. Reviewed in the independently owned detached worktree `.worktrees/codex-review-arch-choice-1b-805909d`; HEAD verified, tracked files unchanged. The HEAD-named `WIP` commit is the exact READY named on BOARD. No live application, provider, cycle or candidate-source changes.

## Remaining blockers

1. **The engine/model context-menu action always throws.** In `app/index.html:27090`, `key` is declared with `const`; the action at `:27096` unconditionally executes `key=menuProject||key`. The actual extracted click handler executed in the independent VM, including the real close-menu behavior, raises `TypeError: Assignment to constant variable.` This happens for same-project as well as other-project targets, so it never reaches `setPlanningActiveThread` or opens the settings. In the cross-project case it can already have changed the selected project before throwing. Replace the reassignment with a distinct local or correctly scoped mutable binding and add an executed event/DOM test, not just a source regex. The author's `planning-architect-choice-index.test.mjs` source-match test passes despite this failure.
2. **A second chat without its own preferences inherits the first chat's legacy thread choice rather than the project default.** The requested contract says a chat with no own value uses the project choice. `planning-architect-choice.mjs:68-110` always prioritizes thread values over project values and `seedPlanningChatPrefsFromThread` has no first-identity marker; `app/index.html:26111`/`:26724` invokes it for each chat identity. Independent execution of the actual page functions: project route/model Codex/gpt-6, legacy thread Claude/opus, migrate first identity and then a distinct second identity → second inherits Claude/opus instead of Codex/gpt-6. The cross-chat leak also exists on read before migration due to thread precedence. Migrate the legacy preference to only the intended original chat, then preserve an explicit project fallback for unrelated new chat IDs; add first-ID, second-ID, reload, and existing explicit override tests.

## Five findings from previous review

| Previous case | Independent result |
|---|---|
| First identity preserves a thread's chosen route/model | Pass for the tested first identity; second identity isolation fails as blocker 2. |
| Explicit default model overrides project model | Pass for the tested saved-empty case. |
| Cross-project engine menu activates correct chat | Fail: blocker 1 is an unconditional runtime exception, including same-project action. |
| Provider metadata project-first/refresh | Project-planning refresh invocation confirmed in source; independent async VM coalescing and TTL refresh pass. No owner-present status test claimed. |
| serviceV2 per-chat route/model | Independent actual guard probe confirms divergent chat route forces legacy path; equal route and empty model can use serviceV2. The real UI and conversation backend integration remain untested. |

## Validation and limits

- Node 24.20.0 targeted choice/index/compose tests **18/18 pass**, illustrating that the existing menu test does not execute the action. `git diff --check 805909d ee3731b` pass. Independent extracted-page probe `.tmp/arch-choice-1b-independent-ee3731b/probe.cjs` produced five passing observations and two failing checks; raw `result.json` records the exact TypeError and cross-chat values.
- Both machine-wide heavy slots were occupied by other owners (`vabes-fable`, `vabes-k`); no full suite, Playwright or other heavy run was started. The author's BOARD report says 1647 total / 1643 pass / 0 fail / 4 skipped, but this reviewer did not repeat it. Prior base review also had an incomplete full run due to low RAM, so this is not an independent zero-net-new-suite claim.
- Provider/CLI and actual installed application acceptance remain separate. This is the third C1B NO-GO on BOARD (52f315e, 805909d, ee3731b); the fourth-NO-GO parking condition is not yet met.

VERDICT: NO-GO — blockers 1–2; independent full suite not run because both heavy slots are held.
