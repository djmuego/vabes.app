# HUB-CREW-SIGNAL-1 — the map stops painting waiting workers red

Priority: P1 (the owner, 2026-11-26, with a screenshot: "циклы работают, а рабочие вверху все оффлайн, все красные, не могу понять") · Global rules: `00-README.en.md`, `..\lanes\LANES-RUN.en.md`

## What the owner sees

The cycles are started. On the map (`/galaxy/`) every worker stands in the rest area with a red dot over the head. He reads it as "all workers are offline".

## Cause (checked on 2026-11-26: the served bundle `hub/index.html`, SHA-256 `eea5457cdcff12b1e41d1bd23710797453f64671b1d2ce5f100ea6882e73d7be`, built on 10.11, and `hub/source/src`)

1. The dot of a worker is green only while the worker stands on a lane that is in an iteration: `.gx-ground-actor[data-ground-assigned]:not([data-ground-assigned='']) .gx-crew-signal::before` (`hub/source/src/components/ground-crew.css:98-102`). At every other moment it has its default colour, a dark red (`:89-97`, `background: #392120; border: 1px solid #a65e55`). A worker is put on a lane only for `lane.inIteration` (`components/GroundCrew.tsx:170`), which the adapter sets for the state `working` alone (`adapter/statusAdapter.ts`, `inIteration: state.toLowerCase() === 'working'`). On his screenshot the hub card says «в итерации 0 · ждут 18 · остановлены 8»: nobody was in an iteration, so all nine dots were red. Nothing was offline.
2. In the served bundle the chip of a lane says «работает» for the state `pause`. The source was corrected on 21.11 (BOARD, `DONE HUB-CREW-WAITING-1121`: `pause` gives «ждёт»), in the live folder only, and the bundle was never rebuilt.

## Goal

Red means trouble and nothing else. A free worker is neutral, and the map says in words when nobody is in an iteration.

## Scope

1. **Dot colours** (`hub/source/src/components/ground-crew.css`): the default of `.gx-crew-signal::before` becomes neutral — `background: #3a4046; border: 1px solid #7b858d`, no glow. In an iteration: the present green. Alarm (`data-ground-alarm='true'`): the present orange. No red in the default rule.
2. **Dot title** (`setCrewLane`, `components/GroundCrew.tsx`): a free worker reads «<имя> · свободен: не в итерации».
3. **The hub card** (`components/nodes/HubNode.tsx`): when «в итерации» is 0 and «ждут» is above 0, one more line under the counters: «Сейчас никто не в итерации: циклы ждут задач или паузу между итерациями».
4. **The adapter line of 21.11** (`adapter/statusAdapter.ts`, `laneStatus`): `if (state === 'pause') return make('idle', 'пауза между итерациями');` — your base still has the old line, so make the same one-line change; and the two texts of `STATUS_MEANING` that go with it: `working` — «идёт итерация», `idle` — «цикл жив: пауза или нет задач».
5. **Legend** (`components/Legend.tsx`): one line — «Точка над героем: зелёная — в итерации, серая — свободен, оранжевая — тревога».
6. **Build.** In your worktree: `cmd /c mklink /J <worktree>\hub\source\node_modules D:\project\vabes.app\hub\source\node_modules` (no install, no download), then inside `hub\source` on Node 24: `node scripts\verify-with-receipt.mjs test` and `node scripts\verify-with-receipt.mjs build`. The build writes `hub/index.html`; commit the sources and the bundle together. Remove the junction before the commit (`cmd /c rmdir <worktree>\hub\source\node_modules`) — it is not a file of the branch.

## Out of scope

Who a worker is and how workers are given to lanes. Voices, scenes, amenities. The board page (`app/index.html`) and the server. Any `/api/control` call.

## Base, branch, mode

IMPLEMENT, Lane-K. Branch `cursor/HUB-CREW-SIGNAL-1`; base — the BASELINE `baseline/primary-20261118-2200`, `5f97c9c01271607285f67fd26a45d0251ef41116` (there `hub/index.html` is the served bundle of 10.11, so the candidate applies to the live folder). It does not wait for row B2.

## Tests

- New `hub/source/scripts/lane-status.test.mjs`: `laneStatus` for `working`, `pause`, `idle`, `stopped`, `memhold`, `stuck`, `cap` and an unknown state — key, label and reason.
- New `hub/source/scripts/crew-signal-colour.test.mjs`: in `ground-crew.css` the default rule has the neutral values, and `#392120` and `#a65e55` stand nowhere in the file; the built `hub/index.html` does not contain `#392120`.
- The hub card line: shown for 0 and 18, absent for 1 and 17, absent for 0 and 0.
- `node scripts\verify-with-receipt.mjs test` green; the whole suite inside `app\`, 0 net-new against the control list of the base (the hub build must not change a file under `app\`; if `verify-with-receipt.mjs` writes an event file inside the worktree, leave it out of the commit).

## Acceptance (PASS), owner-present after apply

1. Open the map while no cycle is in an iteration: the dots are grey, the hub card has the line «Сейчас никто не в итерации…».
2. When a cycle starts an iteration, its worker goes to the site and its dot is green.
3. A cycle sleeping between iterations has the chip «ждёт», not «работает».

## Stop conditions

`hub\source\node_modules` of the primary folder is missing or the build asks for the network: report and stop — no install. The build changes any file outside `hub\`: report and stop.
