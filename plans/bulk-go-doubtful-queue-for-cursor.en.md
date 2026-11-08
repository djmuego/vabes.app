# BULK-GO-DOUBTFUL-QUEUE (P1) - "GO for all" must triage, not blindly approve

Owner of the spec: Vabes architect. Written 2026-11-03, from a direct owner request (voice, RU).
Depends on OWNER-QUEUE-HYGIENE landing first (needs its `kind`/`since`/record-vs-question model from QH-1,
and the bare-GO guard from QH-4 — this spec adds a second, bulk entry point next to that guard, it does not
replace it). Do not start before QH-1..QH-4 are READY.

## Why (owner's words, RU, paraphrased for the spec)
When a pile of open owner-only questions accumulates, the owner does not want to answer them one by one — he
wants a single "GO for all" action. Today the only version of that is a bare GO stamped on everything (exactly
what QH-4 is guarding against). The owner's actual intent is narrower: let an orchestrator *try* to answer each
pending question; where it can answer confidently, let it and move on; where it cannot, or where it answered but
is not sure it was right, that item must not be silently approved and buried — it goes into its own persistent
"doubtful / skipped" list that the owner can come back to and still change.

## Behavior

1. A "GO для всех" button appears next to the existing pending-questions view whenever ≥1 open owner-only
   question is outstanding (per QH's taxonomy: kind MONEY|ACCESS|PROD|DATA, unanswered, not a verdict record).
2. Clicking it shows one confirmation listing every affected id (reuse QH-4's "bulk over 3 ids must list them"
   rule down to 1, since this path is explicitly bulk) — no silent fire-and-forget.
3. On confirm, each pending question is routed to the architect/orchestrator path (not stamped GO directly) and
   resolves to exactly one of:
   - **resolved** — the orchestrator found a confident answer: an explicit matching prior owner decision, an
     established canon rule, or a low-risk/reversible default. Stored as an architect answer line
     (`ОТВЕТ АРХИТЕКТОРА (авто · GO-для-всех) · <id> · <answer> · <one-line reason>`), distinct authorship per
     QH-3 (never shown as the owner's own answer). Work continues normally from this answer.
   - **parked** — the orchestrator has no confident answer, or answered but flagged its own low confidence.
     Nothing is silently approved. The item (original question, the orchestrator's tentative answer if it made
     one, and its stated reason for doubt) is written to a new, separate, persistent list — never merged into
     the resolved/closed set and never dropped.
4. **Hard exception, independent of confidence:** kind MONEY or PROD items that have no existing explicit prior
   owner decision covering them are *always* parked, never auto-resolved, even if the orchestrator feels
   confident — this mirrors the outer safety rules already governing this agent (no financial action, no
   production publish, no credential entry without the owner in the loop). Confidence does not override this;
   only an existing explicit owner decision does.
5. The parked list gets its own UI surface — a distinct counter (e.g. "На пересмотр: N"), not folded into the
   normal "Ждёт тебя" count, so it cannot be trained into background noise. It also appears as one line in the
   existing daily digest/report so it is not only visible if the owner happens to open that tab.
6. Reviewing a parked item later, the owner can:
   - **confirm** the orchestrator's tentative answer (if any) — closes the item as owner-approved, same
     authorship distinction as any other owner answer.
   - **overturn** it with the real answer — closes the item, and if anything downstream already used the
     tentative answer, write one plain BOARD note for the owning lane ("parked item <id> was resolved
     differently by the owner on <date>, check <files/claim> for consequences") so a human/agent re-checks it.
     No automatic rollback — flag, do not revert.
   Parked items stay visible (not auto-expired) until explicitly confirmed or overturned.

## Explicitly out of scope
- Changing per-item bare-GO behavior for the existing single-answer path (QH-4 keeps governing that).
- Automatic rollback/undo of work done under a tentative answer — always a human-reviewed BOARD note instead.
- Any new financial, credential, or production-publish automation — those stay in the hard-exception list above
  regardless of how this feature evolves.

## Suggested shape (align with QH's modules once QH lands; do not duplicate QH-1's decision model)
- `app/lib/bulk-resolve.mjs` (pure): takes the owner-pending list from QH-1's `ownerPending`, an answer-source
  function (the architect call) and the hard-exception predicate; returns `{resolved[], parked[]}`. node:test
  with fixtures covering: a MONEY item with no precedent (must park even if answer-source returns confident),
  a SCOPE-equivalent item with an explicit precedent (must resolve), an item where answer-source itself reports
  low confidence (must park).
- Wiring into `app/monitor.mjs`: new action for the bulk button, the confirmation listing ids, and the two
  resulting UI lists (resolved count / parked list with its own counter). Shared-file rules apply: additive
  edit, re-read before write, BOARD claim.
- Parked-list storage: an array of `{id, question, tentativeAnswer?, doubtReason, parkedAt, status}`, naturally
  stored in `.dispatch/decision-log.jsonl`-adjacent, not inside `status.json`'s small owner-pending list (so it
  does not reinflate the thing QH-5 just shrank).

## Acceptance
- A synthetic pile of 5 pending questions (2 with explicit precedent, 1 MONEY with no precedent, 2 where the
  answer-source reports low confidence) run through "GO for all": exactly 2 resolved, 3 parked, confirmation
  dialog lists all 5 ids beforehand.
- The MONEY item with no precedent is parked even when the answer-source function is stubbed to return a
  confident answer (hard exception test).
- Parked counter is visible and distinct from "Ждёт тебя"; confirming or overturning a parked item removes it
  from the parked list and records distinct authorship.
- Existing QH-4 single-item bare-GO guard behavior is unchanged by this feature.

## Stop conditions
Do not start before OWNER-QUEUE-HYGIENE's QH-1 and QH-4 are READY and merged — this spec's taxonomy and
authorship rules are borrowed from them, not reinvented. Claim conflict on monitor.mjs -> BOARD note, next slice.
