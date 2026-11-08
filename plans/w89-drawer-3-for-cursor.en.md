# W89-DRAWER-3 — wire the reviewed drawer helper at the existing chat panel

Status: NEEDS BUILD. This is one narrow integration slice after W89-DRAWER-2; it does not claim a live voice session or runtime delivery.

## Verified source baseline

- Candidate branch `cursor/W89-DRAWER` is at `4e27d1f39964376baaab4dc9cf2c2c9cafa10905` (W89-DRAWER-2), clean at inspection.
- `app/lib/owl-chat-drawer-layout.mjs` resolves dock vs overlay geometry and state.
- `app/lib/owl-chat-drawer-apply.mjs` applies shell CSS variables, panel classes, width, reduced-motion, open state, and `aria-hidden`; it intentionally does not own chat events or session lifecycle.
- W89-DRAWER-2 review is scoped to the helper. Its `READY` and review report explicitly leave `app/owl-chat.js`/index wiring and renderer acceptance open.
- The W89 contract in `plans/w89-live-drawer-latency-for-cursor.en.md` requires one shared draft/history/controller, an edge-attached desktop drawer with content reservation, and a narrow-screen overlay.

## Owned files

Claim only the existing chat panel integration seam and its focused checks/build artifacts. Before claiming, identify the actual panel selector and toggle/open/close handlers in the current branch and check BOARD for active ownership of each exact file. Do not assume `app/owl-chat.js` exists in this branch: the inspected W89-DRAWER worktree has no such file. If the production chat panel is embedded in `app/index.html`, wire there through the existing panel and handlers; do not add a parallel panel or second session owner. If the needed shared file is already claimed, stop and choose an independent manifest task.

Expected narrow scope: `app/index.html` plus the smallest existing helper/bundle/parity test needed to bring the reviewed helper into the actual panel. Avoid replacing the full HTML snapshot; preserve the current root `SIDEBAR-DOCK` and `BATCH_UI` sections and any newer root shell changes when integrating.

## Behavior contract

1. Opening/closing the existing chat panel calls `applyOwlChatDrawerLayout` with current viewport width, open state, and reduced-motion preference; resize and preference changes update layout without creating a chat/live controller.
2. At the existing desktop breakpoint, the panel is attached to the right edge and reserves the helper's computed shell inset. At narrow widths it is an accessible overlay and causes no horizontal overflow.
3. The existing close/Escape behavior updates the same panel and preserves draft, transcript, selected project, and any live session. Closing is not an implicit microphone/session stop. The existing explicit Stop control remains available and authoritative.
4. Set/restore `aria-hidden` and focus using the existing interaction pattern; do not leave focus in hidden content. Reduced motion disables transition while preserving state changes.
5. No new provider, network request, microphone acquisition, audio playback, or session starts on import, resize, open, or close.

## Acceptance evidence

- Focused test exercises the actual production toggle/resize adapter against a DOM-backed or equivalent harness; asserts helper invocation, same panel identity, open/close, Escape/focus, reduced-motion, and no second controller/session construction.
- Build/parity check proves the embedded production code matches the source helper and parses successfully.
- Renderer evidence at 390px and 1366px shows no horizontal overflow, right-edge dock with content reservation on desktop, overlay on narrow viewport, and preserved chat contents after close/reopen.
- READY reports exact SHA, files, test commands/results, screenshots/evidence paths, and explicitly says runtime/server, live voice, and deployment are unverified.

## Stop conditions

- Stop before editing if exact active file ownership conflicts or the current branch lacks a clear single chat panel/toggle seam; report the missing seam with file/selector evidence.
- Do not modify source outside the claim, restart services, make provider calls, deploy, or integrate into the primary checkout. Work only in the isolated task worktree and keep one slice per claim.