# DRIFT-1116 — review 1 (Lane-S, short form)

Head under review: BASELINE commit `5f97c9c01271607285f67fd26a45d0251ef41116` (`baseline/primary-20261118-2200`), compared with applied `1e7ab83a0adea50602ddb43cd58f97e9513c8ca8`. Worktree `_review-B`, HEAD checked before every run. Command: `git diff --ignore-cr-at-eol -U0 1e7ab83… 5f97c9c… -- app/index.html app/lib/chats-dock-reserve.test.mjs`.

| Scope item | Where (baseline commit) | Result |
|---|---|---|
| The diff shows exactly the six items, nothing more | `app/index.html` hunks at L302, L1781-1784 (+4 rules), L1787, L26665, L26670-26671; `chats-dock-reserve.test.mjs:34` | exactly six; no extra hunk |
| 1. `#feed` gets `max-height:180px` | `index.html:302` | as described |
| 2. Four new rules | `index.html:1781-1784` | as described |
| 3. `#dock #feed` in chats `height:126px` -> `auto` | `index.html:1787` | as described |
| 4. `body.classList.toggle('dock-open',!!DOCK)` | `index.html:26665` (`renderDock`) | as described |
| 5. `main` padding | `index.html:26670-26671`: `main` null-guarded; padding `''` on home and chats, `80px` elsewhere | as described |
| 6. Test pattern `\d+px` -> `38px` | `chats-dock-reserve.test.mjs:34` | as described |
| None of the six inside a generated block | generated blocks: `VABES_PROJECT_PLAN_LAUNCH` L16060-20460, `VABES_CHATS_HUB` L20461-23408; the six items are at L302, L1781-1787, L26665-26671 | all outside; a generator run does not remove them |
| Shipped chats rule matches the test | `index.html:1780` `padding-bottom:38px!important` | matches |

## Behaviour that the change takes away (section 3 of the task)

`renderDock` is the only writer of `main`'s inline bottom padding. After the change, on a section other than home and chats the padding is a fixed `80px` whether the journal is open or not; before, it was `248px` with the journal open (and `''` on home when closed).

- Open journal height: header 38px (`.dh`, `index.html:299`) + `#feed` up to `min(180px,38vh)` + 8px feed padding + 1px border, about 227px on a tall window; less on a short one.
- So with the journal open the last roughly 140-150px of such a page, scrolled to the very bottom, stays under the fixed dock (`z-index:45`). The rows are not lost: collapsing the journal (`▼ свернуть`) restores the full reach (80px padding, dock 38px). The change is the documented intent (journal lies over the page); it is a behaviour loss, not a defect of the code.
- Home with the journal open is also affected: before 248px, now `''` (the CSS padding of `body.home-view main`, 62px).
- Chats: `''` now. The section has `padding:0!important` on `main` and its own 38px page padding at L1780, so the old inline value never applied there.

## Tests (Node 24, machine slot, `_review-B` at `5f97c9c`)

- Whole app suite in `app\`: 1572 tests, 1568 pass, 0 fail, 4 skip; 0 net-new vs the control list of this baseline (`probe-app-2200-fail.txt`, empty). Output: `_review-B\.tmp\audit\drift-suite.tap`.
- `index-main-script-parse`, `chats-dock-reserve`, `chats-browser-embed-parity`, `chats-hub-embed-parity`, `project-plan-launch-embed-parity`: 6 tests, 6 pass.
- Mutation of item 6 (in memory, file untouched): the shipped regex fails when `38px` becomes `40px` and when it is removed; it passes on the real file.

## Non-blocking

1. No test pins the new dock behaviour (the `dock-open` body class, `main` padding 80/''). A later task that edits `renderDock` can silently bring the 248px back or break the overlay. Proposal for the architect: one vm test of `renderDock` (Lane-K).
2. Not checked: whether `#dock.open{z-index:45}` sits above a modal or popup layer that must stay above the dock. Owner-present check on the live board with the journal open and a popup shown.

Defects: none.

VERDICT Lane-S DRIFT-1116 5f97c9c01271607285f67fd26a45d0251ef41116 GO: short form; diff is exactly the six items, none in a generated block; suite 1568 pass / 0 fail / 4 skip, 0 net-new; item-6 regex fails under mutation; open journal covers the last ~140px of non-home/chats pages (collapse restores); no test pins renderDock behaviour (non-blocking)
