# FIX-PPL-HEADER — the header of the project page collapses when the target date is a long text (W201)

Priority: P1 (the page of the project Vabes is unusable on a wide screen) · Found by the owner on 2026-11-15 (screenshot `..\evidence\ppl-header-broken-1115.png`) · Measured by the architect on the live board 7.3.2 at a width of 1900 px · Global rules: `00-README.en.md`

## What the owner sees

Project Vabes, section «Обзор плана»: the name of the project and its instructions are printed one letter per line, and the header is 5 274 px high. Everything below it is pushed off the screen.

## Cause (measured in the page)

- `header.ppl-header` is a grid: `grid-template-columns: minmax(0, 1fr) auto`.
- Its second column is `dl.ppl-header-stats` (`display: flex; gap: 18px`, no wrap above 1024 px). The third item, «Целевая дата», holds a sentence of 106 characters for this project.
- The `auto` column takes the full width of that sentence: the computed columns are `0px 994px`. The first column, `div.ppl-header-main`, gets nothing. Its text inherits `overflow-wrap: anywhere`, so it breaks after every letter instead of overflowing.
- Below 1024 px a media rule already makes the header one column and lets the numbers wrap. Projects with a short date look right.

## Scope

1. `.ppl-header`: `grid-template-columns: minmax(320px, 1fr) fit-content(50%)` — the name block is never narrower than 320 px, the numbers never take more than half.
2. `.ppl-header-stats`: `flex-wrap: wrap; min-width: 0; gap: 8px 18px`; its items get `min-width: 0`; the value of an item (`dd`) wraps by words (`overflow-wrap: break-word`) and is at most `48ch` wide.
3. `.ppl-project-name` and `.ppl-project-instructions`: `overflow-wrap: break-word`. A name must never break after every letter.
4. Where: the source that holds the `.ppl-header` rules and their copy inside `app/index.html`, by exact replacement in both; no bundle generator (README rules 6 and 15).
5. Look for the same pattern nearby: every grid or flex row under `.ppl-*` where a column sized `auto` or `max-content` holds text typed by the owner. List them in the report; change only those that can collapse in the same way.

## Out of scope

The text of the target date; a redesign of the header (that is W202, `plans\project-page-simple-sections-for-cursor.en.md`); Home, map and sphere.

## Tests

- A guard test on the stylesheet text, for the source and for the embedded copy: the first track of `.ppl-header` has a minimum above zero; `.ppl-header-stats` wraps; both copies are equal.
- If `tools/ui-probe.mjs` is on your base, add a fixture with the long date and assert that `.ppl-header-main` is at least 320 px wide at 1280, 1440 and 1920 px. If it is not on your base, say so; do not copy it.
- Whole app suite against the control list of your base.

## Acceptance (owner-present after apply)

Project Vabes, «Обзор плана», on the owner's screen: the name «Vabes» in one line, the instructions as a normal paragraph, the header lower than 260 px, the three numbers on the right with the date wrapped by words, no horizontal scroll. The projects Луна and WebMoon look as before.

## Stop conditions

The rules cannot be changed without running a bundle generator; the source and the embedded copy of these rules already differ (report both versions and stop).
