# AUD-20 — Style tokens and scale check

Priority: P2 · Block 5 · Findings: U-03, U-04 · Depends on: AUD-14 (styles in an external file) · Global rules: `00-README.en.md` · Design: `docs/audit-2026-11-11/06-ui-design.ru.md`

## Context

Static analysis of the page styles on 2026-11-11: 294 KB, about 2900 rule blocks, 191 distinct hex colours and 23 rgba values next to 87 custom properties (used 2113 times), 23 font sizes from 8 px to 26 px, 34 border radii, 31 z-index values up to 1200, 30 distinct media conditions with more than 20 width thresholds (899/900, 479/480, 520/540/560, 620, 700/720, 960/980/981, 1024/1050/1100, 1199/1200, 1500, 1799/1800), 99 `!important`. On one chat screen at 1440 px there are 13 font sizes and 9 radii at once. The brand source of truth is `brand/tokens.css` and `brand/brandbook-ru.md` (see `CLAUDE.md`, "Design quality bar").

## Goal

All visual values come from one token file and fixed scales; a check prevents new raw values; the look of the product does not change in this task.

## Scope

1. **Token file** `app/assets/tokens.css` (source in `app/ui/tokens.css`): colour roles (background, surface, raised surface, border, text, muted text, accent, success, warning, danger, provider colours) mapped to the values of `brand/tokens.css`; type scale 11, 12, 13, 14, 16, 20, 24 px; spacing 4, 8, 12, 16, 24, 32 px; radii 6, 10, 16, 999 px; layers `--z-base 0`, `--z-sticky 10`, `--z-chrome 100`, `--z-dropdown 200`, `--z-drawer 300`, `--z-modal 400`, `--z-toast 500`; breakpoints documented as 640, 1024, 1440 px. No new brand colours are introduced; if a role has no value in `brand/tokens.css`, list it for the owner instead of inventing one.
2. **Mechanical replacement, value-preserving first.** Replace raw values with tokens only where the token has exactly the same value. Everything else goes to a mapping table `docs/audit-2026-11-11/evidence/style-mapping.md` with the nearest token and the visual difference (for example 12.5 px → 12 or 13). Apply the non-identical replacements in small groups, each with before/after screenshots, and only for groups the owner approves in the test sheet.
3. **Layers.** Map every z-index to a layer token. Record the stacking order that the current numbers imply and confirm by test that menus, the main menu overlay, drawers, modals and toasts keep their order.
4. **Breakpoints.** Collapse neighbouring thresholds (899/900, 479/480, 960/980/981, 1199/1200, 1799/1800) to the documented four where behaviour is identical; list the rest with screenshots for AUD-21.
5. **Scale check** `tools/check-style-scale.mjs`, part of the gate: fails on a new hex or rgba colour outside the token file, a font size, radius or z-index outside the scales, a new width threshold, or a new `!important`. Existing violations live in `tools/style-scale-exceptions.json`; the check fails if that file grows.
6. **Minimum text size.** Raise sizes below 11 px to 11 px (labels of cycle roles, counters, timestamps). This is the only intentional visual change of the task; include screenshots.

## Out of scope

Layout changes (AUD-21), component redesign (AUD-22), dark/light themes, changing brand colours.

## Mode

IMPLEMENT in a worktree; several small claims. Visual acceptance by the owner through the test sheet.

## Tests

The scale check with fixtures (allowed, violating, exception present, exception file growth); a computed-style snapshot test for ten key elements before and after the value-preserving pass (identical values).

## Acceptance (PASS)

Value-preserving pass: screenshots at 1280 and 1920 px of Chats, Projects and Settings are pixel-identical apart from the 11 px minimum. Counts after the task: raw colours outside tokens reduced by at least 60 %, z-index values ≤ 7 distinct, exceptions file committed, check green in the gate.

## Stop conditions

A value-preserving replacement changes a computed style; the brand token file lacks a role and the owner has not chosen a value.
