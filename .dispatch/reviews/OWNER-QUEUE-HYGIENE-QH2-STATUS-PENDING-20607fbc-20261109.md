# OWNER-QUEUE-HYGIENE QH-2 review

- Verified at: 2026-11-09T07:45:14+07:00 local; 2026-11-09T00:45:14Z UTC
- READY branch: `cursor/OWNER-QUEUE-HYGIENE-LOOPS-MAIN`
- Verified HEAD: `20607fbc84f0f3afa1abc818cfc544c799a8284b` (matches the latest BOARD READY at 2026-11-09 07:31:43 +07)
- Spec: `D:\project\vabes.app\plans\owner-queue-hygiene-for-cursor.en.md`
- Scope: QH-2 monitor status summary wiring; includes the QH-1 fixture fallback from parent `20607fb`.

## Evidence

- `countOwnerPendingForProjects` uses `ownerPending` per project and reads each configured project?s `status.json` and matching `OWNER-ANSWERS.md`; monitor status exposes its aggregate as `summary.ownerPending`. Existing `readJson`/`readText` wrappers fail to `null` for unreadable or missing input.
- The QH-1 parent?s current status fixture selection remains in the reviewed branch; live status has 2 decisions / 0 legacy verdict rows and the committed fixture has 59/59 legacy rows.
- `node --test app/lib/monitor-owner-queue.test.mjs app/lib/decision-model.test.mjs`: 21/21 passed. `node --check app/monitor.mjs` and `git show --check` passed. The READY reports npm 171/171; the full npm suite was not independently rerun.
- The worktree was clean at verification. No monitor launch, server restart, provider call, or runtime acceptance was performed.

## Review decision

**SCOPED GO** for QH-2 at `20607fbc84f0f3afa1abc818cfc544c799a8284b` and the inherited QH-1 fixture fallback. The implementation connects the accepted decision model to the real monitor status response while preserving the source-only boundary. Runtime behavior and integration remain unverified.

Non-blocking QH-1 test note: a test named `mutation: compacted live status must not satisfy legacy verdict minimum alone` supplies `minLegacyVerdicts: 0`; that case exercises the configurable live-selection branch rather than mutation of the threshold. The separate fallback regression explicitly uses 59 and passes.

## Next bounded task for K

K: next take CHAT-MESSAGE-ACTIONS-1 from the existing absolute spec after an exact single-writer claim check: add stable IDs for legacy chat messages and persisted, mutually exclusive Like/Dislike actions to the existing shared message renderer/store; keep visible order/text unchanged. Keep Listen/Stop, Copy, confirmation actions, speech policy and provider work out of this claim. Add legacy-ID migration, toggle/persistence and 390px action-row fixtures; preserve W89 drawer/live-session behavior; stop at READY, no runtime/provider/restart. Target the current app/owl-chat.js renderer and only its actual backing message store, as identified under the claim.
