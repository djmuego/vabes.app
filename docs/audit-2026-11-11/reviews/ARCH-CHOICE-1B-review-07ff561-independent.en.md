# ARCH-CHOICE-1B C1B — independent STRONG re-review

**VERDICT: NO-GO** for exact READY `07ff5616f1f671a79fa489a7dccabc347f3cdf08`, short-form against `ee3731b822cecab48fa3a759bfd8990eee3438e3`. Own detached worktree `.worktrees/codex-review-arch-choice-1b-805909d` verified at exact HEAD; tracked files unchanged. No candidate/live/provider/cycle modification.

## Remaining blocker: migration depends on which conversation sends first

`app/index.html:26121-26136` writes `project.planning.firstChatIdentity.<project>.<thread>` only inside `migratePlanningPrefsToNewChatIdentity`, and its only call is at `:26738` during message submission. Until then, `shouldApplyThreadPrefForChat` in `app/lib/planning-architect-choice.mjs` treats a missing marker as permission to use the legacy thread preference for **any** chat ID. Creating a new named conversation and giving it an ID does not migrate or identify the previous conversation. Therefore an existing thread with Claude/opus, project default Codex/gpt-6, and a second conversation created before the original's first post-upgrade submit shows/sends Claude/opus in the second conversation. If the second sends first, it is also marked as the first, binding the legacy setting to the wrong conversation. This violates the specified per-chat isolation and project fallback.

Reproduction uses actual `ensureActiveChatId` and `startNewChat` from `app/lib/chats-history-store.mjs` with synthetic storage to produce two distinct valid IDs, then the actual page preference functions in a VM: new chat returned Claude/opus; project fallback expected Codex/gpt-6. A second direct page-function control reaches the same result without history-store setup. Evidence `.tmp/arch-choice-1b-independent-07ff561/{probe.cjs,result.json}`. Previous author test creates the marker by explicitly migrating the first ID before creating the second, so it does not cover this ordering. Bind migration to the actual original identity before it can be replaced (including new-chat/history transitions), and make a missing marker insufficient to give another chat the old thread preference; verify first/second identities before any submit, after submit, reload and history restore, and explicit chat overrides.

## Previous blockers and validation

- Actual extracted engine-menu event runs successfully and activates the correct project/thread in the independent VM; the `const` reassignment defect is closed in this fixture.
- Explicit default, first-identity migration, later identity **after** first migration, project metadata trigger, status coalescing/TTL and serviceV2 divergent-route guard pass focused synthetic checks. Their passing controls do not resolve the ordering blocker above.
- Candidate author choice/index tests **13/13 pass** on Node 24.20.0; `git diff --check ee3731b 07ff561` pass. Independent probe has 7 passing controls and 2 failing checks for the same pre-submit ordering condition; no actual provider or running UI was exercised.
- Machine slot status at test time: one held by another owner, second free, available RAM **3.86 GB** below the 4 GB minimum. No full suite or browser test was started; author reports 1648 / 1644 pass / 0 fail / 4 skipped, not independently rerun. No zero-net-new-suite claim.

This is the **fourth** NO-GO for ARCH-CHOICE-1B (52f315e, 805909d, ee3731b, 07ff561); per `docs/audit-2026-11-11/lanes/LANES-RUN.en.md` section 5, the item is parked for architect decision. Installed provider/model smoke and ACP integration remain separate.

VERDICT: NO-GO — pre-submit new-conversation legacy preference leak; full suite not independently run due memory threshold.
