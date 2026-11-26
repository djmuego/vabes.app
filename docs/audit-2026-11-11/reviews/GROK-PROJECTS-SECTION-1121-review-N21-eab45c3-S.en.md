# N21 GROK-PROJECTS-SECTION-1121 — review (Lane-S)

Head `eab45c38b14daa5412b8406932538b7fe4cd23e8` (slice 1 `24ec4f32`, slice 2 `a2999b9e`, audit doc), base `de92a2728f4b33163519af6996c0cb6d666e3d21`. Reviewer worktree `.worktrees/_review-B`, HEAD checked with `git rev-parse` before each run. Author Grok (other vendor).

## Scope table

| Scope item | file:line | Result |
|---|---|---|
| Registry cycle 1000-1002 duplicating legacy 16-18 collapses to one loop (lamp 2/7 → 1/4) | app/lib/project-section-consistency.mjs:18-30, 36-45 | OK; matches monitor.mjs `lamp()` colours (monitor.mjs:440-448) |
| Dead process is not "in iteration" (interrupted) | consistency.mjs:55-64; field names `procAlive/inIteration/iterMin/logAgeMin` exist in laneStatus (monitor.mjs:225-271) | OK. The compact lane list at monitor.mjs:331 has no `procAlive`; helper must be fed the laneStatus shape (see note 3) |
| Stale architect "waiting" text | consistency.mjs:78-90 | OK, conservative (hold/off lanes are not "dead") |
| Overview "all stopped" counts crashed loops | consistency.mjs:97-100 | OK |
| Catalog-link counter names | consistency.mjs:110-125 | OK |
| Keyboard model: g-sequence 1.5 s, Alt+1..5, [ ], n/b/?, typing/IME/dialog guard, Ctrl/Meta left alone | shortcuts.mjs:60-100 | OK |
| Related jumps never point at self, max 4 | shortcuts.mjs:106-121 | OK |
| Cycle presets only fill fields; +N presets build body for existing confirm of `POST /api/control cap` | shortcuts.mjs:126-155; setCap monitor.mjs:753 (1..capMax validated server-side) | OK; nothing is sent from the helper |
| No edit of index.html / monitor.mjs; pure helpers | `git diff --stat`: 5 new files only | OK; wiring is the INTEGRATION REQUEST 1-7 of the evidence doc |

## Tests (reviewer's own worktree)

- New: `node --test app/lib/project-section-*.test.mjs` at eab45c38: 18 tests, 18 pass.
- Whole app suite inside `app\` (machine slot, Node 24): head 908 tests, 874 pass, 34 fail; base de92a272 890 tests, 34 fail. Failing names diffed: identical (`diff` empty) = 0 net-new. (The 34 are the same pre-existing home/owl-layout failures of this base; the 1572/0 control belongs to another base.) Output `.tmp\audit\n21-*.txt` in the review worktree.
- Mutations (reverted, tree clean): dedupe disabled → 3 tests fail; `inIteration` ignores alive → 2 fail; g-sequence timeout removed → 1 fail; typing guard removed → 1 fail; cap clamp removed → 1 fail. All caught.

## Non-blocking notes (for the integrator, not for this head)

1. Layout: `resolveProjectShortcut` matches `event.key` (`g`, `n`, `b`, go-keys). On the Russian keyboard layout (the owner's) `key` is `п/т/и/с…`, so the shortcuts do nothing. When wiring, map by `event.code` (`KeyG`, `KeyN`…) or add the Cyrillic equivalents; add one test.
2. `iterationPresets` with `cap: 0` (no daily cap configured) returns "+5" → value `capUsed+5`, i.e. the button would *introduce* a cap on an uncapped loop (pinned by the last test line). Hide presets when `cap` is 0/absent, or label them "Set cap N".
3. `dedupeLanesByFolder` keeps the first lane; correct only when legacy lanes come before registry cycles in the feed. Wiring must keep that order or sort legacy first. Also it hides the shadowed cycle's own controls — the integrator must route Start/Stop to the surviving lane.
4. The doc claims no live clicks were done (low RAM); visual and keyboard acceptance in the real page is owner-present.

## Deferred to the owner / integration

Wiring into `app/index.html` and `app/monitor.mjs` (needs its own file claim), live keyboard/click acceptance, RU-layout behaviour.

VERDICT GO eab45c38b14daa5412b8406932538b7fe4cd23e8
