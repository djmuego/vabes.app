# ARCH-HANDOFF-1 — Lane-C review (N04)

## Verdict

NO-GO for the isolated proposal-storage unit at the exact candidate below. No application, chat, MCP, queue, or cycle wiring was reviewed.

- Branch: `fable/ARCH-HANDOFF-1`
- Base: `5f97c9c01271607285f67fd26a45d0251ef41116`
- Head: `0e472374c531f21fa3b815fef377696ee8facd76`
- Review worktree: `.worktrees/_review-C`; exact HEAD verified, clean after review.
- Changed paths: `app/lib/assignment-proposals.mjs`, `app/lib/assignment-proposals.test.mjs` only. `git diff --check` is clean.
- SHA-256 matches the supplemental Windows concurrency recheck: source `3f031632eca4f6cf975ddeedf71afd4d54a59d0e8b66431de89aad6cc06682ef`; tests `b898b459b8c3e037c5766fbacc7c20a8ae9a366968b22e8d71b04976b270e608`.

## Review checks

| Requirement | Result | Source and test evidence |
|---|---|---|
| Concurrent new requests have one durable owner across projects and payloads | PASS | `assignment-proposals.mjs:232,242,259,287`; overlap sweeps at `assignment-proposals.test.mjs:489-518) |
| A stalled writer cannot publish after another request wins, before or after ledger publication | PASS | `assignment-proposals.mjs:287-310`; deterministic stall fixtures at `assignment-proposals.test.mjs:555-601); supplemental two-process Windows run: six of six cases in `ARCH-HANDOFF-1-N04-concurrency-recheck.en.md` |
| Identical retry returns the original receipt; changed payload or target conflicts | PASS | `assignment-proposals.mjs:259-284`; replay and overlap cases at `assignment-proposals.test.mjs:273-314,489-518) |
| Failure before publication leaves no owned ID; failure after publication preserves ownership and permits same-request recovery | PASS | `assignment-proposals.mjs:232-239,270-310`; tests at `assignment-proposals.test.mjs:620-668) |
| Main-chat scope and project-architect scope are enforced in the new handoff API | PASS | `assignment-proposals.mjs:107-120,366-399`; tests at `assignment-proposals.test.mjs:249-271,316-374) |
| Legacy IDs remain globally reserved when another registered project's dispatch directory cannot be inspected | BLOCKER B1 | `assignment-proposals.mjs:220-224`; reproducer `.worktrees/_review-C/.tmp/audit/N04-legacy-scan-fail-open.mjs` |
| Storage stays a pending receipt with no dispatch or cycle side effect | PASS | Two-file diff only; `assignment-proposals.test.mjs:199-233` verifies only the ledger and proposal record change and task, answer, and cycle sentinels remain unchanged. No caller of `createHandoffProposal` exists in `app/`. |

## B1 — Legacy ID scan fails open

`usedInAnotherProject` catches every error raised while resolving another registered project's dispatch directory and treats it as “no matching request ID.” If that directory cannot be inspected, the code cannot prove the ID is free of a legacy proposal, but it continues to publish the global ledger entry and target-project record.

I reproduced this on an isolated fixture: a pre-existing v1 proposal for request ID `assignment-test-0001` in Vabes, plus an injected `EACCES` on `lstatSync` of Vabes' dispatch directory. A new Luna request with the same ID returned success, leaving records in both projects. Output: `.worktrees/_review-C/.tmp/audit/N04-legacy-scan-fail-open.txt`.

**Required fix:** fail closed when a registered project's legacy-proposal directory cannot be verified, or provide another complete way to reserve legacy IDs. Do not write the ledger or target proposal when the scan is incomplete.

**Acceptance check:** retain the legacy Vabes record, inject an unreadable/invalid Vabes dispatch path, and attempt the same ID in Luna. The call must refuse before any write; the Vabes record must remain unchanged and no Luna record or ledger entry may appear. Also retain the normal absent-proposal-folder case and the existing overlap/recovery coverage.

## Tests and mutation checks

- Focused Node 24 run: 27 tests, 27 pass, 0 fail.
- Full app suite at the exact head: 1,587 tests, 1,583 pass, 0 fail, 4 skip, 0 todo. The base control list `.tmp/audit/probe-app-2200-fail.txt` is empty; 0 net-new failures.
- Four temporary single-line mutations were reverted immediately and caught by the fixtures: disabling the ledger owner comparison (9 focused failures), replacing exclusive link publication with overwrite (7/7 selected race/recovery tests failed), bypassing main-chat project scope (1/1 selected test failed), and replacing the ledger's creation time during recovery (1/1 selected test failed). Review worktree is clean.
- Run summaries and mutation summaries are in `.worktrees/_review-C/.tmp/audit/N04-*.txt`.

## Remaining boundary

The storage API requires every writer to receive the same durable absolute `ledgerDir` on a filesystem that supports hard links. No route currently wires this API, and live chat/MCP behavior, ledger-path configuration, and owner acceptance were not tested. Those remain separate integration checks.

VERDICT Lane-C ARCH-HANDOFF-1 fable/ARCH-HANDOFF-1 0e472374c531f21fa3b815fef377696ee8facd76 NO-GO: legacy request-ID scanning fails open when another registered project's dispatch path cannot be inspected; see B1.
