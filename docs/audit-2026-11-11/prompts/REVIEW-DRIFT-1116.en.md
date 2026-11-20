# REVIEW-DRIFT-1116 — review of a direct edit of the live folder (2026-11-16, 13:58)

Priority: P2 · Review only, no code · Global rules: `00-README.en.md`, `REVIEWER.en.md`, `..\lanes\LANES-RUN.en.md`

## What it is

Four hours after `rc-aud-4` was applied (2026-11-16, 10:04:59), two files of the live folder were changed directly, with no task, no branch and no review: `app/index.html` at 13:58:13 and `app/lib/chats-dock-reserve.test.mjs` at 13:58:18. The board has run with this change since then. The architect found it on 2026-11-18 by the file times and by comparing the live file with the file of the applied head (ruling 78). Nothing was overwritten: the change is part of the baseline taken under queue row B1. This task reviews it after the fact, as if it had been a branch.

## The change

Line numbers are those of `app/index.html` at the applied head `1e7ab83a0adea50602ddb43cd58f97e9513c8ca8`.

1. Line 302, the rule of `#feed`: `max-height:180px` added beside `height:180px`.
2. After line 1780, four new rules:
   - `body.dashboard-sec-chats.dock-open .chats-vsc-bottom-stack{z-index:5}`
   - `#dock.open{z-index:45}`
   - `#dock.open #feed{height:auto;max-height:min(180px,38vh)}`
   - `body.dashboard-sec-chats #dock.open #feed{max-height:min(140px,36vh)}`
3. Line 1783: `body.dashboard-sec-chats #dock #feed{height:126px;…}` became `height:auto`.
4. After line 26660: `document.body.classList.toggle('dock-open',!!DOCK);`
5. Line 26665: `document.querySelector('main').style.paddingBottom=SEC==='home'&&!DOCK?'':(DOCK?248:80)+'px';` became `const main=document.querySelector('main');` and `if(main)main.style.paddingBottom=SEC==='home'||SEC==='chats'?'':'80px';`
6. `app/lib/chats-dock-reserve.test.mjs`, line 34: the pattern `padding-bottom:\s*\d+px!important` became `padding-bottom:\s*38px!important`.

In words: the opened journal («Лента событий») no longer pushes the page up by 248 pixels; it lies over the bottom of the page with a height limited to a share of the window, and the chats section no longer gets a bottom padding from this code.

## What to do

Review the difference between the applied head and the BASELINE commit of row B1, limited to these two files: `git diff 1e7ab83a0adea50602ddb43cd58f97e9513c8ca8 <baseline commit> -- app/index.html app/lib/chats-dock-reserve.test.mjs` (it must show exactly the six items above; anything more is a finding). Short form, in a review worktree at the baseline commit:

- none of the six items sits inside a generated block of `app/index.html` (`VABES_PROJECT_PLAN_LAUNCH`, `VABES_CHATS_HUB`); if one does, the next run of the generator removes it — say which;
- `app/lib/index-main-script-parse.test.mjs` and both parity tests pass; the whole suite inside `app\` equals the control list of the baseline;
- on a section other than home and chats, with the journal open: can the last rows of the page still be reached, or does the journal cover them for good (before the change the page got 248 pixels of bottom padding)? State what the code does; this is the one behaviour the change takes away;
- the test of item 6 still fails under its own mutation.

Review file `..\reviews\DRIFT-1116-review-1.en.md` with the table of ruling 18, then `VERDICT <lane> DRIFT-1116 <baseline commit> GO|NO-GO: …`. A NO-GO changes nothing on the live board: the architect turns its findings into a task for Lane-K.
