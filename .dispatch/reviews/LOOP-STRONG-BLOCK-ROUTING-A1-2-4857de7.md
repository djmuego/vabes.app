# LOOP-STRONG-BLOCK-ROUTING A1-2 review

- Candidate: `cursor/LOOP-STRONG-BLOCK-ROUTING`, verified HEAD `4857de78d059bc8d4dd3b1484fceaa9a725b7218` (READY abbreviated SHA `4857de7`).
- Verdict: NO-GO for A1-2 acceptance; core routing/persistence is source-reviewable, but queue-unavailable observability required by the spec is missing.
- Evidence: read-only review of `app/lib/loop-outcome-cli.mjs`, `app/lib/loop-outcome-cli.test.mjs`, `tools/codex-loop/cursor-loop.ps1`, `tools/codex-loop/config.json`, and A1 spec. Existing focused tests passed 22/22 (`node --test app/lib/loop-outcome.test.mjs app/lib/loop-outcome-cli.test.mjs`). No runner was launched; no runtime claim.
- Finding: `appendPlanLine` falls back to `<laneDir>/PLAN-NEEDED.md`, and returns `planAppend.target`, but neither CLI nor PowerShell runner logs `plan queue unavailable` when configured queue is absent/unwritable. The runner logs only `decision.log` and `planLine`; thus the spec's explicit observability requirement is unmet. Current tests cover fallback file creation but not this log.
- Next bounded K task: on missing/unwritable `planQueueFile`, preserve the fallback append and expose/log exactly `plan queue unavailable`; add CLI/runner-adapter coverage for absent and unwritable primary queue; submit newer READY SHA. Keep no runner launch/restart, preserve STOP/HOLD and all caps.
- Scope: source only; cross-project rollout remains outside A1-2.
