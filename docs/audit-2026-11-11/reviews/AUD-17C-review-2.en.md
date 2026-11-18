# AUD-17C cross-review 2 (rework r1)

Reviewer: **Cursor-A** · Branch: `cursor/AUD-17C` · Head: `2fa93c37a5b0dce5730ad73a963a3a13db860edf` · Parent review: `AUD-17C-review-1.en.md` (NO-GO)

**Verdict: GO-with-notes**

## Blocker closure

| Review-1 item | Status |
|---------------|--------|
| BLOCKER three-strike probe before recover when listener present | **closed** — `board-watchdog.ps1` lines 136–152; test `watchdog waits for three probe failures when a listener is present` |
| FIX probe streak test | **closed** — included in focused 7/7 |
| FIX NoWindow / Start-Transcript flash | **open note** — `-NoWindow` still hits `Start-Transcript` at script open; owner acceptance per review-1 FIX 1 |

## Scope (diff `9c0c85b..2fa93c37`)

`launch/start-monitor.ps1`, `launch/board-watchdog.ps1`, `launch/install-autostart.ps1`, `app/lib/board-autostart.test.mjs` only — in scope.

## Tests (Node 24, reviewer)

- Focused `board-autostart.test.mjs`: **7/7 pass**
- Full suite: **1408 tests, 22 fail**, names match `probe-app-0004-fail.txt` (+1 board-autostart test vs probe list; **0 net-new** vs baseline failure set)

## Integration note (not blocker)

`11065ac` is not an ancestor of `2fa93c37`; branch forked at `9c0c85b`. **Transplant onto rc-aud-2** before `rc-aud-3` merge (NIGHT-RUN integrator rule).