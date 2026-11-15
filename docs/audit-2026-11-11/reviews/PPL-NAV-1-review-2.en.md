# PPL-NAV-1 review 2 (rework)

**Reviewer:** Cursor-B · **Branch:** `cursor/PPL-NAV-1` · **Base:** `91cc145fdf2a290360845334e7167db7e8707281` · **Head:** `ffd5280080a071c074f873fd9a7274af32e2c2e2` · **Worktree:** `_review-B` (detached)

## Rework vs review-1 (ruling 46)

| review-1 item | rework |
| --- | --- |
| BLOCKER 1 multiline import tail in embed | `tools/build-project-plan-launch.mjs` `stripModuleSyntax` uses multiline-aware `import`/`export` strip; `build-project-plan-launch-strip.test.mjs` |
| FIX 1 parity only byte-equal | `project-plan-launch-embed-parity.test.mjs` compiles embed script via `vm.Script`; `embedProjectPlanLaunch` supports temp `htmlPath` only |
| index.html mass regen in slice 1 | Rework removes spurious embed regen from branch diff vs `76a7209` (`git diff --stat 76a7209..ffd5280`) |

## Scope table (ruling 18)

| Item | Status | Evidence |
| --- | --- | --- |
| BLOCKER 1 fix | done | No `from './project-nav-model` in live embed; strip test green |
| Parity + parse gate | done | `project-plan-launch-embed-parity.test.mjs` L29–36 |
| Previously failing parse tests | done | `chats-tts-index-integration`, `chats-tts-review`, `owl-audio-runtime` — included in focused 18/18 |
| Nav unit tests | done | `project-nav-model` + `project-plan-launch` 32/32 |
| Suite vs base 91cc145 | done | App suite 1425 tests, **18** fail (subset of base 19), **0 net-new** per `.worktrees/cursor-PPL-NAV-1/.tmp/audit/ppl-nav-1-fail-diff-vs-91cc145.txt` |

## Tests (_review-B @ ffd5280, `cd app`)

- Focused BLOCKER bundle: 18/18
- Focused PPL: 32/32
- Full app: 1406 pass / 18 fail / 1 skip

**Verdict: GO**