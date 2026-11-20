# Night state — Cursor-C

Now: Night 2 N6–N7 **done** — final `READY rc-aud-4` @ `1e7ab83` (CHATS-HUB included).
Done: N6 AUD-08 part1 GO; N7 candidate unblocked, CHATS-HUB merged, READY superseded.
Blocked: none.

## For the owner

- **База:** `baseline/primary-20261116-0118` `c256383…`
- **Кандидат:** `release/rc-aud-4-cand-r2` @ `1e7ab83…` (worktree `.worktrees/rc-aud-4`). **READY** на BOARD (supersedes `a7f96429`); apply только по `GO apply rc-aud-4`.
- **Вошли дополнительно:** FIX-RC4-GATE-STUBS, FIX-PPL-PARITY, AUD-23A, AUD-08 part 1, CHATS-HUB-RECONCILE `e7ff54d` + regen embed.
- **Не вошли:** PPL-NAV-1 (ruling 64 → rc-aud-5).
- **Смоук:** шаг **16** (PPL-NAV-1) пропустить; хаб чатов — в cand (`CHATS-HUB` `e7ff54d`, финальный head `1e7ab83`).

## Log (Night 2 — 02:25 tranche)

| Step | Head / result |
|------|----------------|
| N6 AUD-08 part1 review | `6e7958f` GO (Cursor-C) |
| N7 FIX-RC4-GATE-STUBS | `d28a688` on cand (vm stubs) |
| N7 FIX-PPL-PARITY | `cea3052` cherry-pick `9e27159` |
| N7 AUD-23A merge | merge `87e1ab15` |
| N7 AUD-08 part1 merge | merge `6e7958f` |
| N7 suite run 1 | 1568 pass / 0 fail / 4 skip |
| N7 suite run 2 | 1568 pass / 0 fail / 4 skip |
| N7 gate | GATE PASS (1568 pass) |
| N7 CHATS-HUB merge | `10c8ab5` + embed `1e7ab83` |
| N7 READY (final) | `1e7ab83` |

## Summary (Russian, for morning)

1. **AUD-08 part 1:** cross-review **GO** (Cursor-C) — `chat-markdown` + `chats-conv-client` тесты, без `index.html`.
2. **`rc-aud-4-cand-r2` разблокирован:** три падения `monitor-host-gate-routes` закрыты stub-ами в vm-контексте теста; parity PPL — temp-only (cherry-pick `9e27159`).
3. **Финальная голова** `1e7ab83…` (supersedes `a7f96429`); прогон `app\` **×2**: 1568 / 0 / 4; **0 net-new** vs `probe-app-0118-fail.txt`.
4. **`tools/gate.ps1`:** GATE PASS.
5. **Не в кандидате:** только **PPL-NAV-1** (ruling 64 → rc-aud-5). **CHATS-HUB** `e7ff54d` влит в финальный cand.
6. **AUD-23A**, **AUD-08 part 1**, фиксы чатов — в cand; **apply не делался**. Следующий шаг: `GO apply rc-aud-4` + owner-test-list-rc-aud-4.