# W103 — Today: app panel in the landing-site design + owl professions, display wing, new owls, 3D-ready storyboard (owner 01.11) — P0 today

## A. App panel redesign = landing site design system (P0)
Owner dislikes the current panel design and colours; the landing site (vabes.app, site-v2) is the reference.
1. Extract tokens from site-v2/src/v2.css into `app/styles/tokens.css` (colours dark/light incl. --gold/--cyan, glass, lines, radii, shadows, Inter + JetBrains Mono, spacing scale). One source: a small script copies/validates tokens so site and app never drift.
2. Restyle in this order, each a separate branch behind a feature flag `ui.v2`: header + nav → project/lane cards → buttons/chips/inputs → owl bubble/badges (W96) → tables/logs → settings → modals. Floating glass header, calm spacing, no 2000s look.
3. PASS per screen: before/after screenshots at 1280/1600, RU/EN, dark/light; no layout regressions; contrast AA.
Owners: Codex (strong) writes `plans/design/app-ui-v2-map.md` (every screen → site component it copies, token mapping); Cursor implements screen by screen.

## B. Landing atelier: professions and skills (P0 site)
Each owl card in the atelier shows: name, profession, 3–4 skills, its colour. Click → the owl says ONE line about its zone (2 variants RU/EN, random, no repeat); text in bubble = spoken text; voices from the W98 bank (generated once).
| Owl | Profession | Skills | Line example (RU) |
|---|---|---|---|
| Vabes (main) | Architect & product | plans, specs, decisions, research | «Я рисую план. Команда строит по нему — без хаоса.» |
| Ada | Developer & DevOps | code, builds, releases, fixes | «Пишу код и собираю релизы. Ломается — чиню.» |
| Evi | Reviewer & security | code review, secrets check, permissions, quality | «Проверяю каждую строчку. Чужих ключей в коде не будет.» |
| Bytey (new) | QA & on-call | tests, smoke runs, logs, incidents | «Тик-так! Тесты прошли — можно выпускать.» |
| Sofa (new) | Docs & knowledge | docs, Obsidian, reports, visual QA | «Записываю всё важное, чтобы утром ничего не потерялось.» |
Names Vabes/Ada/Bytey/Evi/Sofa and professions are approved by the owner; use the identity mapping in plans/characters/vabes-family-approved.json. Explicit customer aliases remain editable.

## C. Owl styling by profession (subtle; don't spoil the main owl)
- **Display wing (all owls, owner idea):** one wing is a thin glowing display panel (owl's colour, simple UI glyphs: bars, code lines, checkmarks); the other, normal wing taps/swipes it. New gestures: `tap`, `swipe`, `command` (tap → the screen flashes → a W100 signal leaves the owl). Used during real work; idle = screen dimmed.
- **Main engineer button:** during busy work, occasionally (on real ARCHITECT DECISION / handoff events, max 1 per 2 min) a small button appears next to Vabes, she presses it with the free wing, it flashes gold and disappears, a gold decision signal goes out.
- Profession accents: Vabes — tiny gold compass/blueprint mark on the chest (keep everything else); Ada — small headset + amber status LEDs; Evi — monocle lens + shield glint; Bytey — mint stopwatch on the chest, quick eyes; Sofa — round glasses, quill-like ear tufts, parchment/indigo palette.
- Rig rule: new parts are added as SVG groups with data-part names (`wing-screen`, `wing-screen-content`, `accessory`) in app/mascot/theme-art.js themes and site/public/assets/owl.svg; existing parts and animation names unchanged.

## D. Two new owls (Bytey, Sofa)
- Built as SVG rigs (same data-parts as theme-art.js robot/hologram), not raster images, so they animate like the others.
- Concept art first (owner generates with Nano Banana / any image model, prompts below), then Codex converts the concept into a rig spec, Cursor draws the SVG theme.
- Prompt Bytey: "Cute stylised owl character, QA tester, mint and white palette, small stopwatch emblem on chest, one wing is a thin glowing holographic display with test checkmarks, the other wing tapping it, big curious eyes, clean vector style, soft studio light, premium minimal, same proportions as a chibi owl mascot, white background, front view".
- Prompt Sofa: "Cute stylised owl character, documentation keeper, warm parchment and indigo palette, round glasses, ear tufts shaped like quill feathers, one wing is a thin glowing display showing text lines, the other wing writing on it, calm wise expression, clean vector style, premium minimal, chibi owl mascot proportions, white background, front view".

## E. 3D-ready storyboard (plan, so the owls can get 3D bodies later)
Codex produces in `plans/design/owl-bible/`:
- character sheet per owl: turnaround front / 3⁄4 / side / back, proportions in head units, colour codes, accessory list;
- expression sheet (8 moods from the atelier) and pose library (fly, land flare, perch, tap display, swipe, argue, high five, sleep);
- rig spec: bone list (root, body, head, eyelids, pupils, beak, wing-L/R with 3 segments, display panel, tail, feet) with ranges — the same names as the 2D data-parts, so 2D → 3D maps 1:1;
- storyboards for W99 scenes 1–16 and W102 matrix: 4–8 frames each with timing.
Later: 3D models via Blender or a 3D generator (Higgsfield 3D / Meshy) from the turnarounds.

## Implementation plan (today, in order)
1. Codex (strong, lane C): app-ui-v2-map.md (A) + profession/display-wing rig spec (C) + update OWL-DESIGN-PACK (choreography includes tap/swipe/command and the engineer button) + owl bible outline (E). Exact files, timings in ms.
2. Cursor K: tokens.css + header/nav restyle behind `ui.v2` → cards → buttons (A); in parallel site atelier profession cards with text lines (B, no voice yet).
3. Cursor K after Codex's rig spec: display wing + tap/swipe/command gestures for Vabes/Ada/Evi (C); engineer button behaviour.
4. Owner: generate concept art for Bytey and Sofa with the prompts above (or approve names/roles) → Cursor builds the two SVG themes (D).
5. ElevenLabs bank: 2 profession lines × 5 owls × RU/EN (≈1,200 chars), generated once (W98 bank).
No deploy/main without owner GO; shared files by exact claim.
