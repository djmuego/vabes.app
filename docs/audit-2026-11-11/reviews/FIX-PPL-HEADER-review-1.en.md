# FIX-PPL-HEADER review 1 — Cursor-B

**Verdict:** GO  
**Branch:** `cursor/FIX-PPL-HEADER`  
**Head:** `95d7f86dd72cb3292eec23f7db9d539a451baa1c`  
**Base:** `11065ac178de450ca51f930703f776f019dba076`

## Scope table

| Item | Status | Evidence |
|------|--------|----------|
| 1 ppl-header grid minmax 320px + fit-content(50%) | done | `app/lib/ppl-header-layout.mjs` L3; index embed per test |
| 2 stats flex-wrap, dd max 48ch | done | L6–12 |
| 3 name/instructions break-word | done | L14–17 |
| 4 source + index exact replacement | done | diff: index.html + layout module |
| 5 similar layouts report | done | `PPL_SIMILAR_AUTO_TEXT_LAYOUTS` L20–24 |

## Tests

- Focused: `ppl-header-layout.test.mjs` 2/2, `index-main-script-parse` 1/1 (Node 24).
- App suite: per READY line, 0 net-new names vs probe-app-0004 on base.

## Notes

- ui-probe fixture deferred on base (noted in READY).