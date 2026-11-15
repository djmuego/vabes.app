# CHAT-MESSAGE-ACTIONS-1 review ac3aabf

Reviewed at: 2026-11-09T08:03:08+07:00 local (2026-11-09T01:03:08Z UTC).

Candidate: cursor/CHAT-MESSAGE-ACTIONS, verified READY SHA ac3aabfe609163f2ba8cc1fae05e7d582f84b4ac.
Spec: D:\project\vabes.app\plans\chat-message-actions-and-single-confirm-for-cursor.en.md.

Verdict: NO-GO for this source-only candidate. The bounded task calls for the current app/owl-chat.js renderer and its backing history store. This commit changes the project-planning renderer/store in app/lib/project-plan-launch.mjs and its generated app/index.html bundle; app/owl-chat.js is unchanged at this SHA. The Home chat remains on its separate state.history / saveHistory() path, so the requested legacy-history ID migration is not delivered there.

The commit does wire stable IDs and mutually exclusive feedback for planning messages: loadProjectPlanningMessages normalizes and persists changed rows, and the planning/chat-hub click handler toggles feedback and saves that planning localStorage entry. This is real planning-chat behavior, but it does not satisfy the requested Home chat call site.

Scope note: regenerating app/index.html also changes unrelated planning behavior, including the default architect channel and meta-architect/thread identity handling. Keep those changes out of the next bounded slice and preserve the current root shell during any later integration.

Evidence:
- At initial verification, worktree HEAD exactly matched the READY SHA and was clean; parent was current root HEAD 0dc0e661fa93ac238c70c54e10ee93a9cf495455.
- git show --check passed.
- Independently reran existing tests: node --test app/lib/chat-message-store.test.mjs app/lib/project-plan-launch.test.mjs; 24/24 passed.
- After that verification, follow-up uncommitted files appeared in the worktree, including changes to app/owl-chat.js and new message-store binding/build files. They are not part of SHA ac3aabfe609163f2ba8cc1fae05e7d582f84b4ac and are not reviewed here; at the time recorded above, current HEAD remained ac3aabfe609163f2ba8cc1fae05e7d582f84b4ac. Preserve them and submit a clean newer READY before another review.
- No runtime, restart, provider, or deployment actions.

Next bounded task for K: exact single-writer claim check and claim the current app/owl-chat.js plus its actual history store. Normalize persisted legacy history before first render: keep existing non-empty IDs; assign unique stable IDs once to missing/ephemeral IDs; preserve role/text/order/feedback; persist only when changed. Keep the existing mutually exclusive up/down toggle and saveHistory behavior. Add load/reload/render and user/assistant toggle fixtures. Reconcile the uncommitted follow-up files already present in the worktree; do not treat them as READY. Keep TTS, copy, confirmations, provider work, runtime/restart, and unrelated generated planning-index changes out. Submit a clean newer READY with full SHA.
