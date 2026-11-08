VERDICT: GO cursor/W113-DATA-RECONCILE 656f93f19b6a3769004c3c21eec06d71767f3d42

# Review W113-DATA-RECONCILE (lane S, 2026-11-05)

- Scope: pure audit module app/lib/voice-line-bank-integrity.mjs (+test) and text-only data under data/voice/*, docs/characters/cast.json. No audio, no network, no secrets, no processes; not a SEC area.
- Module: parses lines.jsonl, rejects duplicate ids, chars/textHash mismatches, non-draft status; cross-checks budget counters, generation manifest (approvedToSpend/batchGenerationEnabled false, audioFilesGenerated 0, humanLineIds exist) and cast hero coverage. Read-only fs access.
- Tests: focused 3/3; full npm test 100/100.
- Mutation: set data/voice/budget.json countedDraft.pilotVabesLines 181 -> 160 on the real file: focused 2 pass / 1 fail (budget test caught). Reverted (worktree clean).
- Nits (non-blocking): negative paths for audioFilesGenerated != 0, manifest guards, textHash and cast-coverage validators have no tests (disabling the audioFilesGenerated guard + budget value 5 stayed green); the data diff vs loops-main is large because the branch carries the whole data/voice bank.
- Scope: source/data only; not applied to runtime, no generation approved.
