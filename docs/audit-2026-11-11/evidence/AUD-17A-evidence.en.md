# AUD-17A evidence

## O-08 path bug (`.worktreessonnet-review-B-1-r2node_modules`)

- **Symptom:** empty folder at repo root named `.worktreessonnet-review-B-1-r2node_modules` (missing `\` between `.worktrees`, `sonnet-review-B-1-r2`, and `node_modules`).
- **Source:** lane runner `tools/claude-sonnet-loop/iteration-prompt.md` line 7 instructs the Sonnet review loop to create `D:\project\vabes.app\.worktrees\sonnet-review-<item>` and run `mklink /J <worktree>\node_modules …`. The folder name matches review item **B-1-r2** (BOARD 2026-11-03). No deterministic script outside `tools/*-loop/` concatenates that path; the stray directory is consistent with a one-off agent shell mistake, not a checked-in path helper bug.
- **Out of scope edit (lane runner):** do not edit `tools/claude-sonnet-loop/*` in this slice.
- **Mitigation added (non-wired):** `app/lib/agent-worktree-path.mjs` + test — canonical `path.join` for worktree and `node_modules` paths.
- **Proposed prompt patch (for a later lane PR):** after line 6 in `iteration-prompt.md`, add: “Build paths only via `node -e \"import { agentWorktreeDir, agentWorktreeNodeModules } from './app/lib/agent-worktree-path.mjs'\"` or PowerShell `Join-Path`; never concatenate `.worktrees`, the worktree name, and `node_modules`.”

## Escalation ledger wiring patch (do not apply in AUD-17A)

Target: `app/monitor.mjs` `escalateStaleDecisions` / `escalatedDecision` (baseline ~389–409).

```diff
+import { createEscalationLedger } from './lib/escalation-ledger.mjs';
+const escalationLedger = createEscalationLedger({
+  file: path.join(TMP, 'escalation-ledger.jsonl'),
+});
@@ function escalateStaleDecisions() {
-      if (!attentionDecisionEligible(policy, d, Date.now()) || answeredDecision(key, d) || escalatedDecision(key, d)) continue;
+      const now = Date.now();
+      const decisionId = `${key}:${d.id}`;
+      if (!attentionDecisionEligible(policy, d, now) || answeredDecision(key, d) || escalatedDecision(key, d)) continue;
+      if (!escalationLedger.shouldEscalate(decisionId, now)) continue;
       try {
         const outcome = appendAttentionHandoff({ key, decision: d, questionsFile: pr.questionsFile, answersFile: answersFile(key), afterMinutes: policy.afterMinutes, mode: policy.mode, stamp: stampLocal(), cleanText: value => maskSecrets(clean(value)) });
-        if (outcome.handedOff && !outcome.already) slog(`escalated ${key}/${d.id} to architect${outcome.recovered ? ' (handoff marker recovered)' : ''}`);
+        if (outcome.handedOff && !outcome.already) {
+          escalationLedger.recordEscalation(decisionId, now);
+          slog(`escalated ${key}/${d.id} to architect${outcome.recovered ? ' (handoff marker recovered)' : ''}`);
+        }
       } catch { slog(`attention handoff failed for ${key}/${d.id}; will retry`); }
```

`escalatedDecision` remains the owner-answers marker; the ledger dedupes restarts and 12h repeats.

## Inventory run (primary, read-only)

### Review 1 rework (cursor/AUD-17A, Cursor-B)

- Tool: committed `tools/cleanup-inventory.ps1` at rework head; one Node batch classify (`tools/cleanup-inventory-classify-cli.mjs` NDJSON lines); BOARD read via `boardPath` inside Node (no PS reclassification).
- Output: `D:\project\vabes.app\.tmp\cleanup-inventory-20261114-1909.{json,md}` (log `.tmp\audit\aud17a-inv-run-rework.log` partial).
- Duration: **142.7 s**.
- Linked worktrees: **217**; **primary** `D:/project/vabes.app` **28.4 GB** (excluded from class totals).
- Class totals (linked only, GB / count): **removable** 1.18 / 6 · **review** 16.47 / 172 · **keep** 5.96 / 39 (linked sum ≈ **23.61 GB**).
- Before/after safety: `git worktree list` lines **218→218**; stash count **5→5**; `.worktrees` folders **216→216**; primary `HEAD` **0c16839…** unchanged.

### Prior report (superseded for totals — architect review 1 NO-GO)

- `cleanup-inventory-20261114-1733.*` used manual reclassification; do not cite.