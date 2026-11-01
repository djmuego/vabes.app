# W107 — Integrate the cyber owl Vabes (first hero) into the app; keep the classic owl (owner 01.11) — P0

Owner accepted the 2D cyber owl "Vabes" (gold V) as the first hero. Try it in the app and see how it looks.

## Package (ready, in repo)
brand/agents/chibi-team-v01/01-vabes/runtime/
- vabes-puppet.js — standalone engine: `const owl = await VabesPuppet.mount(el, {rigUrl, partsBase})` → `owl.play(name)`, `owl.scene()`, `owl.actions` (~105), `owl.setSound(bool)`, `owl.setIdle(bool)`, `owl.isBusy()`, `owl.destroy()`.
- rig.json + parts/*.webp (14 layers: head, body, arms, hands, legs, head views 3/4/side/back, full side/back/3-4).
- preview.html — open via a local static server to try every action.
- Reference demo with buttons: ../demo-2d/vabes-hero-2d-demo.html; flight clip ../demo-2d/vabes-fly-to-menu.mp4.

## Product rules
- Two owl styles, chosen at onboarding and in Settings → Совы → Стиль (W105):
  - **Classic** (current cartoon owl + its console) — default for the Child audience band (W104); kids' behaviour.
  - **Cyber team** (Vabes first; Ada, Byte, Evi, Sofa later) — for schoolkids, adults, pro.
- Switching style: the old owl leaves **together with its console** (fly-out / fade), the new one arrives (W94 handoff rules). The cyber owl brings its own devices (they appear per action), so the classic console is hidden in Cyber style.
- Never delete the classic owl code/assets.

## Integration steps (Cursor K, branch cursor/W107, behind flag `owl.style=cyber`)
1. Copy runtime into app/mascot/cyber/ (engine + rig + parts); serve via the existing static route; CSP: script from self, images from self.
2. Mount on the main screen in the owl's place; size the stage to the current owl slot; pause rendering when hidden; respect Quiet/Night (sound off, setIdle(false) at night).
3. Map real events to actions (first pass): CLAIM→sigTask, commit/READY→sigCode, tests start/pass/fail→sigTestRun/sigTestPass/sigTestFail, REVIEW GO/NO-GO→sigGo/sigNoGo, ARCHITECT/OWNER decision→sigDecision, sub-agent→sigSubAgent, quota warning→sigLimit, owner returns (input after idle)→built-in greeting; idle → random action list (already inside the engine). Owner bubble approvals (W96) stay in the app UI.
4. Style switch in Settings + onboarding choice; Child band → Classic by default.
5. Tests: event→action mapper (pure, fixtures); browser smoke: mount, play 10 actions, no errors, no overlap with cards at 1280/1600.
6. Report screenshots; no deploy/main without owner GO.

## Known limits (2D cut-out)
Beak opens via overlay; fingers move as a whole hand; body turns use static side/back sprites; small seams possible at shoulders. 3D only if the owner decides later.

## Owner clarification 01.11 (later): naming and choice in the UI — canon
Two owl families, both kept:
| UI name RU / EN | id | What it is | Members | Default for |
|---|---|---|---|---|
| **Мультяшные** / **Cartoon** | `cartoon` | current flat 2D owls (white owl + her siblings: robot, hologram, …) with the classic console | existing classic owls | Child band (6–10) |
| **Кибер-команда** / **Cyber team** | `cyber` | volumetric 3D-look owls (rendered art, animated as 2D cut-out puppets now; real 3D later) | Vabes (leader, gold V) + the team Codex is drawing in brand/agents/chibi-team-v01 (02-bid, 03-ada, 04-ori, 05-evi, 07-pip, 08-patch, …) | Schoolkid, Adult, Pro |
Do NOT label the cyber family "3D" in the UI (it is not real 3D yet); use "Кибер-команда" with a small hint «объёмные».

Onboarding order: download → token → language → **age band** (W104) → **style: Мультяшные / Кибер-команда** (pre-selected by age, owner can override; preview cards with an animated owl each) → **main owl** from that family → interface.
Settings → Совы → «Стиль команды»: the same two cards; switching = old team flies away with its console, new team arrives.
Store: `owl.style = cartoon | cyber`, `owl.main = <id>`. Mixing families on one screen is not allowed.
