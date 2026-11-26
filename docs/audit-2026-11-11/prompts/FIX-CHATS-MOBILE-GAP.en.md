# FIX-CHATS-MOBILE-GAP — an empty band under the chat at phone width (W203)

Priority: P1 (visible in every narrow window of the chat) · Found by the owner on 2026-11-15 (screenshot `..\evidence\chats-mobile-bottom-gap-1115.png`) · Measured by the architect on the live board 7.3.2 (`rc-aud-3`) at 438×875 and 1440×900 · Global rules: `00-README.en.md`

## What the owner sees

Section «Чат и работы», window at phone width: between the message box of the chat and the event bar «Лента событий» at the bottom there is an empty black band about 46 px high. On a wide screen there is none.

## Cause (measured in the page)

- The event bar `#dock` is `position: fixed; bottom: 0`. In the chats section its row is 34 px high plus a 1 px border: 35 px.
- Below 900 px the room for the bar is reserved twice:
  1. `body.dashboard-sec-chats .shell{min-height:calc(100dvh - var(--top-h) - 44px);height:calc(100dvh - var(--top-h) - 44px);flex:1;min-height:0}` — the first `<style>` block of `app/index.html` (live line 156): the shell stops 44 px above the bottom of the window;
  2. `body.dashboard-sec-chats #s-chats.page--chats-vsc{height:auto!important;padding-bottom:38px!important;min-height:0}` — `<style id="vabes-chats-owner-ux-1109">` (live line 1767): the chats page reserves another 38 px inside that shell.
- From 900 px up, `body.nav-top.dashboard-sec-chats .shell { height:calc(100dvh - var(--top-h)); min-height:0; }` inside `@media (min-width:900px)` of `<style id="vabes-global-codex-shell-1110">` (live line 2162) cancels the first reservation. Only the padding is left, and at 1440×900 the gap between the chat and the bar is 2 px.
- At 438×875: the shell ends at y 832, `#chatsHubHost` ends at 794, the bar starts at 840. The band is 46 px: 38 px of padding plus 8 px between the shell and the bar.
- `--top-h` is set from the measured top bar by a script (`ResizeObserver`); it is not part of the defect.

## Scope

1. **One reservation for the event bar in the chats section**, at every width and in both menu modes (`body.nav-top` and the side menu): the shell of the chats section runs to the bottom of the window, and the `padding-bottom` of `#s-chats.page--chats-vsc` is the only reservation. Preferred change: rule 1 above loses its `- 44px` in both places; the media rule from 900 px up then repeats it — remove it or keep it, and say which. If you introduce a custom property for the height of the bar (for example `--dock-h`), it is used in exactly one place.
2. **Where:** `app/index.html` only, by exact replacement. These rules sit in the head style blocks, outside every generated bundle (`<!-- VABES_*_START -->` … `_END`), so no generator is run. Line numbers on your base can differ from the live ones: find the rules by their text. First `git grep -n "page--chats-vsc{height:auto" -- app tools` and `git grep -n "dashboard-sec-chats .shell" -- app tools`: a copy of these rules anywhere else (a patch tool, a fixture) is changed the same way or named in the report.
3. **The same pattern elsewhere**, at 438 px width: a section whose own container reserves room for the bar while `.shell` does too (`.shell`, `body.nav-top .shell` and `body.home-view .shell` all carry `- 44px`). List what you find with the measured gap. Change only a section that shows an empty band of more than 8 px between its content and the bar when the content fills the window. Content that ends hidden under the bar is a different defect: list it, do not fix it here.
4. The open feed (`#dock #feed`, 126 px) keeps today's behaviour: it opens over the chat.

## Out of scope

The look of the event bar; the feed; the layout of the chat itself; `env(safe-area-inset-bottom)` (the board is opened on this computer only); Home, map and sphere; every bundle generator.

## Mode

IMPLEMENT. Branch `cursor/FIX-CHATS-MOBILE-GAP`, base by ruling 22 of `..\night-1115\RULINGS.en.md`.

## Tests

- A guard test on the text of `app/index.html`, new `app/lib/chats-dock-reserve.test.mjs`: no rule whose selector names `dashboard-sec-chats` and `.shell` has a `height` that subtracts room for the bar, inside or outside a media query; the chats page rule keeps one `padding-bottom` reservation. Put the `- 44px` back once on purpose: the test must fail; then restore.
- If a headless browser is already on your base (Playwright in `node_modules`, or `tools/ui-probe.mjs`), add a check of `#dock.top − #chatsHubHost.bottom` at 390×844, 438×875, 768×1024 and 1440×900: between 0 and 4 px each time. If none is there, say so; do not add a dependency.
- `app/lib/index-main-script-parse.test.mjs` and the whole app suite inside `app\` against the control list of your base (ruling 29).

## Acceptance (PASS), owner-present after apply

«Чат и работы» at phone width (narrow window or the browser pane of the desktop app): the message box sits directly on «Лента событий», no black band. Wide screen: as before. In the console of the page, at any width:

`Math.round(document.querySelector('#dock').getBoundingClientRect().top - document.querySelector('#chatsHubHost').getBoundingClientRect().bottom)` → between 0 and 4.

## Evidence

The diff of `app/index.html` (only the rules named above, plus any from scope item 3); the list of scope item 3 with measured gaps; the mutation result of the guard test; the four measured gaps if a headless browser was available.

## Stop conditions

A generator or a patch tool rewrites these rules in `app/index.html` (name it and stop). The chats page needs the 44 px of the shell for something else (name it, with the measured effect, and stop).
