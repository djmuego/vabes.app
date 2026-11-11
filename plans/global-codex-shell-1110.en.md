# Global Vabes shell — Codex-inspired layout, 10 November 2026

Status: owner-approved implementation scope. Primary root: D:\project\vabes.app. This document is canonical for the global shell and main page; the existing chat system remains as it is. The owner's latest correction supersedes the chat-shell redesign as the current task.

## Decision

Use the owner's Codex desktop screenshot as a close reference for geometry, density, typography, alignment and restrained surfaces. Keep Vabes branding and original assets. The existing Start/Stop/Report buttons and the current compact system meters (CPU, RAM, disk; the source currently renders three) are liked by the owner and must remain functional and visually intact. Preserve the current chat/project tree, messages, named sessions, composer, right work pane, CLI/MCP routes and cycles. Do not copy Codex branding, code or proprietary assets.

## First implementation slice

- Transform the global horizontal section navigation into a compact left icon rail on desktop, with accessible labels/tooltips and current-section state. Archive and Alerts stay reachable in this rail. On narrow screens, the menu opens on demand as an overlay.
- Keep the global action buttons and status meters in the upper chrome. Make a compact header with Vabes name, connection indicator and existing actions. The sensor styling and scale remain unchanged.
- Reduce excess vertical chrome on the main page and give the content an orderly, quiet work area. Use the existing gold accent sparingly and avoid large rounded cards and decorative outlines. Preserve the existing project content and actions.
- Do not redesign the chat interior in this slice. The meta-architect stays in Chats under a compact Multi-orchestrator category, without an oversized pinned appearance; call/settings relocation is a separate chat-specific change only if requested after the global shell is reviewed.
- Keep the existing Vabes widget; owner will supply a separate visual reference for its later styling.

## Safety and acceptance

Do not modify monitor, loop engine, provider routes, session storage or data. No board restart or cycle start is part of visual QA. Claim exact files on BOARD; preserve concurrent edits and make a reversible source backup. Accept only after 1280x720 and 1920x1080 screenshots in dark/light, and checks that all sections, top buttons, sensors, popovers, chat, projects and keyboard navigation work. Any layout that hides existing actions or causes horizontal clipping is a regression.
## 10 November implementation and validation

- In app/index.html, the existing global section navigation is a 52 px desktop icon rail. Alerts and Archive remain reachable in that rail. The owner subsequently moved Start/Stop/Report from the rail footer into the right side of the header.
- At 899 px and below, the section menu is closed by default and the existing menu button opens it as an overlay. The brand and actions use separate rows to avoid collision. At desktop widths, the error banner and event feed clear the icon rail.
- The Chats CLI channel click handler now targets channel buttons only. The active terminal surface prevents background chat renders from stealing terminal focus. The generated Chats hub block and submitProjectPlanningMessage segment were verified unchanged by SHA-256 during this patch.
- File-mode Edge screenshots inspected at 600x800, 1280x900 and 1920x1080 in dark mode. The 600 px viewport exposes chat without an expanded navigation panel; the 1280/1920 viewports keep the rail clear of the error banner and feed. The offline banner is expected because no board process was started. All 18 focused Chats hub/voice tests passed.
- Live-board checks, light-mode screenshots, real sensors, and action/keyboard acceptance remain open for the integration window; the present visual QA is not a release acceptance.

## Header refinement, 10 November

- The actual approved Vabes logo geometry from brand/logos/logo-champagne.svg is embedded inline in the primary header, replacing the small standalone owl symbol. The original Vabes animated owl remains a separate event widget. The logo is vertically aligned by the header grid.
- Start, Stop and Report sit together in the right header action group, with the sound, wake microphone, notification and power controls. Their existing IDs, event handlers and pressed states remain intact. The wake microphone moved out of the left navigation.
- CPU, RAM and disk readings default to one horizontal group at the far right of the header. A previously saved owner preference for the rail is still respected; the three source-defined readings and visibility settings are unchanged.
- In Chats on desktop, the title and quieter Call/Settings buttons share one row toward the left of the chat header; Workspace remains at the far right. The narrow-screen composer still exposes its existing Call/Settings controls. The Vabes pinned-row treatment belongs to the separate Chats interior slice.
- File-mode Edge screenshots at 600x800, 1280x900 and 1920x1080 were reviewed and saved under .tmp/global-codex-shell-1110/header-*-final.png. These screenshots contain no live board data. The focused Chats hub and voice tests pass. The existing dashboard-nav-home.test.mjs still asserts that Report/Start/Stop live in the rail footer; that assertion is stale after the owner's explicit right-header decision and needs update in its owning test slice. No board restart or cycle action was performed.
