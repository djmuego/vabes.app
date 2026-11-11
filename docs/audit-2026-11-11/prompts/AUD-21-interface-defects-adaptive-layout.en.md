# AUD-21 — Interface defects and adaptive layout

Priority: P1 for part 1, P2 for part 2 · Block 5 · Findings: U-01, U-02, U-03, U-05 · Depends on: part 1 — none beyond the baseline; part 2 — AUD-20 · Global rules: `00-README.en.md` · Design: `docs/audit-2026-11-11/06-ui-design.ru.md`

## Context

Checked on the live board at widths 390, 768, 1024, 1280, 1440 and 1920 px (sections Chats, Projects, Settings, Feed): no horizontal page scroll and no element beyond the right edge at any width. Defects found:

- Settings tab «Голос и мозг агента» is empty: the panel `#settings-panel-voice` contains only `<div id="owlVoiceSettings"></div>` and no script refers to that id. The voice module already has a builder for the status card (`buildOwlVoiceBrainStatusCard`, commented "source-only; owl-chat wires later").
- At 390 px the chat page stacks the chat list (250 px high), the conversation and the workspace (260 px); the message list is about 35 px high. The sensors line (CPU, RAM, disk) covers the bottom of the chat list.
- Targets below 28 px: search field 26 px, «Чат проекта» and «Открыть проект» 26 px, «Важное / Всё» 24 px, cycle number buttons 43–58 × 26 px, icon buttons 24 × 24 px, one control 17 × 17 px.
- Compose box inset 16 px on the left and 23 px on the right relative to the neighbouring panels; chat list rows inset 8 px left and 9 px right (measured at 1440 px).

## Goal

Part 1: no empty or broken screen and no off-scale target on desktop widths. Part 2: the chat page is usable from 390 px to 1920 px with a defined layout per width range.

## Scope

**Part 1 — defects (small, do first)**
1. «Голос и мозг агента»: render the status card from the existing builder (reasoning route, voice engine, microphone permission, wake word, last fallback) and the existing voice controls if they are available in the settings API; if a control is not wired yet, show a one-line explanation with a link to «Звуки». Never an empty panel. Do not edit voice-live runtime files; only call their exported builders.
2. Target sizes: minimum height 32 px for buttons, inputs, chips and segmented controls on the pages listed above; icon buttons 32 × 32 px with the icon unchanged; under `@media (pointer: coarse)` 40 px.
3. Symmetry: compose box insets equal on both sides; chat list row insets 8 px on both sides; verify card paddings in the workspace panel stay equal.
4. Disk indicator: warning colour from 90 % used and a tooltip with free GB (data from AUD-17 when available, otherwise the existing sensor value).

**Part 2 — adaptive chat layout (after AUD-20)**
5. Width ranges and layouts:
   - 1440 px and wider: three columns — chat list 256 px, conversation at least 480 px, workspace 400–520 px, resizable with the existing handle;
   - 1024–1439 px: workspace collapses to a tab strip and opens over the conversation;
   - 640–1023 px: chat list becomes an overlay drawer; conversation and workspace switch;
   - below 640 px: one pane per screen with a bottom tab bar «Чаты · Беседа · Окно»; header in one row; compose box pinned to the bottom with safe-area padding; sensors move into the menu.
6. Rule for every width: the message list keeps at least half of the viewport height.
7. The main menu overlay, chat list collapse and workspace collapse introduced in W195/W196 keep their linked behaviour; restate it as a small state table and test it.
8. Keyboard: visible focus ring; arrow keys move within the chat list; Esc closes menus and drawers; the streaming reply region has `aria-live="polite"`.

## Out of scope

Home, Hub, map and sphere (frozen); redesign of cards and message bubbles (AUD-22); mobile support for the terminal beyond not breaking the layout.

## Mode

IMPLEMENT in a worktree; two claims (part 1, part 2). Visual acceptance by the owner through the test sheet with screenshots at 390, 768, 1024, 1280, 1440 and 1920 px.

## Tests

- A DOM test that the voice settings panel is non-empty after render with fixture status.
- A pure layout-state function `chatLayoutFor(width, prefs)` with a table of cases, including the linked collapse behaviour.
- The audit probe as a script `tools/ui-probe.mjs` (targets under 32 px, text under 11 px, elements beyond the viewport, message list height share) run against a fixture page; thresholds asserted.

## Acceptance (PASS)

Part 1: the settings tab shows content; the probe reports zero targets under 32 px and zero text under 11 px on Chats, Projects, Settings and Feed at 1280 px; insets equal. Part 2: at each of the six widths the probe reports no overflow and a message list of at least 50 % of the viewport height; owner signs the screenshots.

## Stop conditions

A fix needs changes in voice-live or Home files; a target cannot reach 32 px without changing a frozen layout (list it).
