# False provider-limit classification in Codex iteration logs

## Decision

Treat this as a P0 reliability defect in the existing provider-limit classification path. A match inside an echoed diff, fixture, documentation, quoted example, or tool output is not evidence that the current provider refused the current request. Keep STOP/HOLD and all permission checks unchanged. Do not restart a runner to reproduce the incident.

## Evidence and bounded scope

The owner-provided incident identifies `.dispatch` evidence in `tools/codex-loop/logs/2026-11-01/iteration-052724-016.log`: the matched text was a JSON fixture line visible inside a git diff. Source search shows provider-limit classification in `app/managed-loop.mjs` and the Codex automation streams CLI output into per-iteration logs in `tools/codex-loop/cursor-loop.ps1`. The exact path is therefore an architecture/review finding; runtime correction is not yet claimed.

K owns one isolated fix slice after checking active claims: make classification consume only authoritative current-invocation provider response evidence, with explicit source/context, and never scan arbitrary accumulated transcript text or historical log content. If the CLI does not expose a reliable structured refusal signal, return `unknown` and preserve normal STOP/HOLD handling; do not infer a provider limit from quoted text or a generic `429` mention.

## Acceptance

- A true provider refusal in the authoritative response position is classified with provider, project, request type, and reset time or `unknown` when unavailable.
- The same refusal text inside `git diff`, fixture JSON, docs, quoted conversation, tool output, an older iteration, or a RESULT explanation does not trigger provider-limit classification.
- Add offline fixtures for both positive and negative cases, including the reported fixture-line-in-diff incident.
- No live provider calls, process control, runner restarts, permission changes, quota bypass, or fabricated reset time.
- Keep the original source/log evidence and report source-level fix and live runtime state separately.

## Ownership and stop condition

Only edit the exact classifier and focused tests after confirming no active writer. If the authoritative CLI response cannot be distinguished safely from echoed text, stop with `BLOCKED` and report the missing signal; do not broaden matching heuristics. This handoff does not authorize editing active runner files or changing operational state.


## Finite review gate — owner reports four repeated rounds

Current branch HEAD was independently resolved read-only as73eaf16ae38512ec4bc00bbf1c26ddc039e9fbe1. Existing verdict at that SHA is NO-GO for unsupported assumed JSONL event types; no new source review is needed without changed code or material evidence. Review identity is task+commit+acceptance-version+evidence-hash, not wall-clock timestamp. Keep one verdict and route the bounded fix to K; do not ask the owner to adjudicate the same technical defect.

C scope decision for the next bounded fix: where the installed supported CLI has no proven authoritative invocation-level refusal signal, return unknown/null and clearly mark quota telemetry unavailable; do not invent positive fixtures or broaden transcript regexes. Prove that echoed fixtures/docs/tool outputs cannot create a limit, and that unsupported types remain unknown. Preserve ordinary failure/STOP/HOLD/bounded retry behavior; unknown is not permission to auto-resume or retry indefinitely. If no compatible safe change can be established, park this unit as BLOCKED-SIGNAL with exact evidence and proceed to another canonical task. Two unsuccessful fixes require C architecture/scope decision, not a fifth same-SHA review or forced GO. Source/runtime integration still separately reviewed.
