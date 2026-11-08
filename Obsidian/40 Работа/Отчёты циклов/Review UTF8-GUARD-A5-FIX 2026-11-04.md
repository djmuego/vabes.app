VERDICT: GO cursor/UTF8-GUARD-A5 d791ccfe6b23069e614bb90eaa825049e1ad6e37

# Review UTF8-GUARD-A5-FIX (stack e1a5a54 -> 9870e9e -> 0f8afe3 -> d791ccf)

- Fixes the earlier NO-GO (0f8afe3): `looksLikeCp1251Mojibake` now counts only Р/С followed by a non-Cyrillic-letter, so clean RU with capitalised Р/С words is no longer refused or "repaired".
- `repairWatchedString` is gated on marker count / cp1251 improvement; `repairStatusDocument` touches watched paths only.
- Tests: `npm test` 120/120 in the worktree; focused utf8-guard + status-json-io 22/22.
- Mutation: removed the `CYRILLIC_LETTER` check (every Р/С counts) -> 1 test failed (caught); reverted.
- Security checklist: no secret read/printed; `--apply` requires `--architect-go` and writes `.bak` first; no network; no process control; only status.json watched fields and the board-state snapshot write path (explicit UTF-8). CLAUDE.md floor untouched. Live `status --apply` stays gated.
- Nits: a clean text with exactly one stray Р/С-before-punctuation is not flagged (threshold 2, intentional); `tools/repair-status-utf8.mjs` has a hard-coded fallback root path (env override exists); monitor.mjs wiring covered only by the lib test.
