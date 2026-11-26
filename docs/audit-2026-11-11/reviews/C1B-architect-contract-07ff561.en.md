# C1B legacy preference ownership

**Decision requested from the architect.** Ratify or amend the rule below and record the disposition on BOARD. ARCH-CHOICE-1B remains PARKED after its fourth NO-GO on `07ff5616f1f671a79fa489a7dccabc347f3cdf08`. Rework requires an explicit architect decision under section 5 of the [lane procedure](../lanes/LANES-RUN.en.md). The [independent review](ARCH-CHOICE-1B-review-07ff561-independent.en.md) identifies the submission-only ownership marker.

## Proposed rule

Within the project and thread being migrated, **A is the conversation that was active with the legacy thread settings at upgrade**. Its stable identity owns the legacy provider and model before any post-upgrade send. This applies both to an existing UUID and to an older active conversation awaiting its first UUID. A new-chat or history transition must preserve this association before it replaces the active conversation. A title, archive row ID, or send order cannot establish ownership. If the original conversation cannot be identified in older data, use project defaults for otherwise unconfigured named chats and leave the legacy values unassigned. This last case is a proposed fallback for architect decision.

For each preference, an explicit chat setting takes precedence. A alone inherits any applicable legacy thread setting, then falls back to the project. B and subsequent distinct chats fall back directly to the project. An explicitly cleared model means the provider default and omits the request model. Reopening a snapshot resolves preferences for its original conversation. Reload and repeated sends preserve ownership. The picker and outgoing request must agree.

## Executable acceptance

Run from the repository root with Node 24. The argument selects the source checkout. Use both commands on the same revision.

```powershell
$checkout = '.worktrees/codex-review-arch-choice-1b-805909d'
$check = 'docs/audit-2026-11-11/reviews/C1B-architect-contract-07ff561.mjs'
node $check $checkout
node $check $checkout --legacy-without-id
```

| Step | Action with in-memory storage | Required observation |
| --- | --- | --- |
| 1 | Seed A with a conversation and legacy Claude/opus. Set the project default to Codex/gpt-6. Repeat with and without a pre-existing UUID for A. | A resolves Claude/opus before its first send. |
| 2 | Create B while A is unsent. Read B immediately and after reloading the page functions against the same storage. | B resolves Codex/gpt-6 both times. |
| 3 | Run first-send selection for B before A. Supply one local history message so B can be restored. | B selects Codex/gpt-6 for the request and retains it afterward. |
| 4 | Restore A from history and run its first-send selection. Reopen B. | A resolves and selects Claude/opus. A and B have distinct identities. A's existing UUID, if present, and B's UUID survive restore. |
| 5 | In B explicitly select Claude and clear the model. Reload, then return to A. | B keeps the override and omits its request model. A keeps its identity and Claude/opus. |

Both commands must exit 0 with zero mismatches for this ordering check to pass. On the parked candidate, Node 24.22.3 returned exit 1 twice. With A already identified, **7 of 13** comparisons failed. With A initially lacking a UUID, **6 of 12** failed. B selected Claude/opus in both runs. Restored A with an existing UUID selected Codex/gpt-6. Restored A initially lacking a UUID showed Claude/opus before sending but selected Claude/gpt-6 across the two stages of its first send.

The [fixture](C1B-architect-contract-07ff561.mjs) runs the candidate's named-chat creation, history store, preference functions, and first-send selection code in a Node VM. Reload creates a fresh VM over the same in-memory storage. The fixture observes the provider and model used to form a request and stops before transport. Browser rendering, backup I/O and provider execution are outside this evidence. Future source refactoring may require updating the fragment adapter while keeping the observable expectations intact. A passing fixture closes only this ordering check.
