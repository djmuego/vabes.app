# W96 — Alerts and approvals in the owl's bubble on the main screen (owner 01.11) — P0 UX

Owner: short alerts must appear neatly on the main screen in the owl's speech bubble (the free space above the owl), with a button he can click right there. Today a popup appears and vanishes before he can click. Also: centre the owl on the main screen; finish the long-awaited branch lines from the owl to the cards.

## B-1 (P0) Bubble alerts with inline action
1. Source: the existing decision/permission/alert queue (same items as the GO/NO-GO cards). No new decision engine.
2. Bubble content: one line title (≤60 chars), one line context (project · lane · ID), buttons: **Подтвердить / GO**, **Отклонить / NO-GO**, **Подробнее** (opens the existing card/panel).
3. Timing: visible at least 7 s; the timer pauses while the pointer is over the bubble or it has keyboard focus, and restarts at 4 s after leaving; never disappears mid-click. After timeout it does NOT get lost: it collapses into a small counter badge on the owl ("2") — click → bubble reopens with the queue (‹ 1/2 ›).
4. One bubble at a time; queue ordered by severity then age; dedupe by request ID.
5. Safety: one-click GO in the bubble only for routine items (review/scope inside the canon). Items tagged MONEY / ACCESS / PROD / DATA-deletion show only **Подробнее** in the bubble — the decision is made in the full card with its evidence. Every bubble action writes the same BOARD/answer record as the card (actor = owner, source = bubble) and shows a 5 s «Отменить» link.
6. Quiet mode / night (W91): no sound, no flight; bubble still appears silently only for critical items; routine items go straight to the badge.
7. Accessibility: buttons reachable by Tab, Esc collapses to badge, aria-live="polite" for routine and "assertive" only for critical.
PASS: fake-clock tests (≥7 s, hover pause, focus pause, collapse to badge, queue order, dedupe, restricted categories have no inline GO, undo); browser check on the dashboard at 1280 and 1600 widths.

## B-2 (P1) Centre the owl on the main screen
The owl in the app's main screen (dashboard / flow home) is visibly off-centre. Centre it horizontally in its column at all widths (1280, 1440, 1600, 1920), with the bubble anchored above it and not clipped. Screenshot evidence at each width.

## B-3 (P1) Branch lines owl → cards (long-promised)
Lines from the owl to the project/lane cards must actually connect to the card edges (recompute on resize/scroll/collapse), animate a soft pulse along the line of the lane that is active, and a subtle glow behind the owl when any lane works. Reduced motion → static lines. Use existing flow-home code; no new heavy library.

## Routing
Cursor K, after N2-1 (flight speech) — B-1 first, then B-2, B-3. Files app/index.html, app/owl-dashboard.js, app/flow-home.js are shared: claim exactly, branch only. Strong-model review for B-1 safety rules (architect C).
