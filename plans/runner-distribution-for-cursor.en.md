# RUNNER-DISTRIBUTION v2 — the loop fixes must reach Luna, WebMoon and Red Hub (chief architect, 2026-11-03 04:20 +07)

v2 replaces v1 (03:30). Changes: one canonical path; deploy name; who applies; canary order and PASS rule; plan-needed consumer; staggered wake-up after a provider reset.

## Gap
A1 (strong-block routing) and A3 (provider-limit wait) were wired only into Vabes's own `tools\codex-loop` and `tools\claude-sonnet-loop`. The lanes that circled tonight run their own copies: `D:\project\AI-Assistant-Luna\tools\*\cursor-loop.ps1`, `D:\project\webmoon\tools\*\cursor-loop.ps1`, `D:\project\Red-Hub-Pro\github-repository\tools\*\cursor-loop.ps1`.

## Design
1. **One canonical runner:** `tools/runner/vabes-loop.ps1` + `tools/runner/runner-version.json` (slice 1, 477c828, already uses this path; the `tools\loop-runner\` path in the A1-4 note is superseded). Per-lane behaviour stays in each lane's `config.json`. No project-specific logic in the runner.
2. **Deploy name:** always `<laneDir>\cursor-loop.ps1` — the monitor recognises lanes by that file name. Each deployed lane gets `<laneDir>\runner.json` `{ "runnerVersion": "...", "deployedAt": "...", "backup": "..." }`; `/api/status` shows `runnerVersion` per lane.
3. **Dry run (K):** `tools/runner/distribute.mjs --lane <n> --dry-run` prints the diff and classifies every hunk as `fix` / `project feature` / `unknown`. Any `unknown` hunk → BLOCKER, no apply.
4. **Apply (C only):** `--apply` only after a BOARD line `CHIEF ARCHITECT GO RUNNER <lane>`. It writes `cursor-loop.ps1.bak-<stamp>` next to the script, then the new script, then appends `RUNNER <lane> v<version>` to that project's board. Never touches `config.json` (keys are added in place per ENGINE-INTEGRATION rule 3), never commits to the project's git.
5. **Canary order:** Red Hub Codex #12 → Luna Codex #3 (outside a Luna release gate; it circles most) → WebMoon Codex #8 → Claude lanes #4, #9, #13, #5 → Cursor lanes. PASS = the next iteration is classified correctly (a RESULT line, or a limit sleep with fails=0). One lane at a time; rollback = restore the .bak and RESTART that lane.
6. **Plan-needed consumer (A1-5, missing so far):** lane #5 (Opus) reads every `planQueueFile` and answers `PLAN READY <project>:<id> <path>`. A provider-limit refusal never parks an item; a third pick of a parked id sleeps `idlePauseMinutes`, visible to the guard.
7. **After a provider reset** lanes wake 3 min apart, Luna first (no RAM spike).

## Acceptance
Every lane in `/api/status` reports `runnerVersion`; a MODEL_STRONG block in a non-Vabes lane produces PLAN-NEEDED and the lane continues; no lane lost its config; Opus answers PLAN READY for parked items.
