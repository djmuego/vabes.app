# CHATS-OWNER-FIXES-1110-FIX-8 review

- Candidate: `4f7035fe30f8288f1e8d78cfb1c7d8486ec21eef` on `cursor/CHATS-OWNER-FIXES-1110-FIX-1`.
- Decision: **NO-GO**, scoped to FIX-8 at this exact source SHA. Runtime and served behavior remain unverified.
- Review time: 2026-11-10T19:58:19+07:00.

## Finding

The generated `VabesProjectPlanLaunch` object in `app/index.html:10125` no longer exports `renderPlanningChatsComposeDock`. The production caller at `app/index.html:13189` reads that property and falls back to an empty string when it is absent. `app/lib/chats-hub.mjs:414-417` only renders the bottom compose dock when `planningComposeHtml` is non-empty, so this candidate removes the Chats workspace message form. The source function still exists at `app/lib/project-plan-launch.mjs:2710-2718`; the defect is the generated bundle export list.

The added regression in `app/lib/project-plan-launch-index-wire.test.mjs:8-16` checks only the corrected Russian spelling and does not assert that the compose-dock API remains exported. The READY line reports 4/4 focused checks; they were not independently rerun in this review. No runtime, server, provider, or cycle actions were taken.

## Bounded next task for K

After exact claim checks, restore `renderPlanningChatsComposeDock` in the `VabesProjectPlanLaunch` export list in `tools/build-project-plan-launch.mjs`, regenerate `app/index.html` with that standard build tool, and add a regression proving the generated export is present and produces a form containing `[data-planning-form]`. Keep the spelling assertion. Preserve the existing untracked worktree artifacts; do not clean or delete them. Submit a clean newer full-SHA READY. No runtime integration, restart, deploy, provider call, or main change.

Untracked worktree files were excluded from this source review and left untouched.
