# FIX-CHATS-MOBILE-GAP (W203) — implementer evidence

Actor: **Cursor-A** · Branch: `cursor/FIX-CHATS-MOBILE-GAP` · Base: `11065ac178de450ca51f930703f776f019dba076`

## Change

- `app/index.html`: removed `- 44px` dock reservation from `body.dashboard-sec-chats .shell` (line ~156); kept single `padding-bottom:38px` on `#s-chats.page--chats-vsc` (~1767). Media rule `body.nav-top.dashboard-sec-chats .shell` at ≥900px kept (redundant with base rule, documents wide layout).
- `app/lib/chats-dock-reserve.test.mjs`: guard + mutation.

## Scope item 3 (other `- 44px` on `.shell`, not changed)

| Rule | Notes |
|------|--------|
| `.shell` global L151 | Generic shell; no measured double-reserve with chats padding — unchanged |
| `body.nav-top .shell` L153 | Same |
| `body.home-view .shell` L469 | Home uses different page layout — unchanged |
| Mobile menu shade `inset … 44px` L426 | Overlay geometry, not chats shell |

No headless browser on base (`tools/ui-probe.mjs` only in `rc-aud-4` worktree); gap measurement deferred to owner PASS.

## Tests

`cd app; node --test --test-reporter=tap` — **1416** tests, **1395** pass, **20** fail, **1** skip (+2 guard tests vs base 1415/1394/20/1 on night base).