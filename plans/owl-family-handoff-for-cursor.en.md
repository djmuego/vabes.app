# W94 — Owl family: one owl per section, fly-out / fly-in handoff (owner 01.11, night) — P0 for app image

Owner intent: Vabes has its own "superheroes" — a family of programming owls, alive like a tamagotchi / minions. Today 3 owls (Sofa — natural, Cybra — robot, Perla — hologram); the owner will add more soon, so the system must accept N owls from a registry. The widget is never switched off on any section: the owl only flies and lands somewhere. Roles are cosmetic (the real architect is the agent lane); the main white owl is "the architect" by character.

## Behaviour
1. Owl registry `app/mascot/family.mjs`: id, name, appearance theme, role label (architect / builder / reviewer / tester …), voice hints, sound pack id, personality defaults (links to owl-persona). Adding an owl = one registry entry + art; no code changes elsewhere.
2. Section → owl assignment. Settings → «Совы» → mode:
   - `single` — one chosen owl everywhere;
   - `rotation` (default) — fixed round-robin by section order (3 owls today: Overview/Main → main owl, then next, next, repeat);
   - `random` — random owl per section change, never the same owl twice in a row;
   - per-section override table (owner can pin an owl to a section).
3. Perches. Every section declares 1–3 landing spots via `data-owl-perch="<id>"` on real blocks (header slot, card corner, panel edge). The main owl on Main sits in the top menu. If no perch is visible, fall back to the header slot. Perch never covers buttons/text (collision check with bounding boxes; 8 px margin).
4. Handoff on section change:
   - same owl → it flies from the old perch to the new perch along a gentle curve (no teleport, no ghost copy left behind);
   - different owl → the old owl takes off and exits through the nearest screen edge; the new owl enters from the opposite edge, lands on the perch, does one short greeting gesture (wave/nod/tilt) and, at most, one ≤3 s bubble (OWL-1 rule);
   - total ≤ 1.6 s; interruptible: a fast section switch cancels the flight and goes straight to the latest target; never two owls of the same id on screen; the outgoing owl is removed from DOM after exit.
   - `prefers-reduced-motion` or Quiet mode (W91) → crossfade ≤200 ms, no sound, no bubble.
5. Per-section scenario table (implementer fills from the real section list, Opus reviews): section, owl in rotation, perch, entry edge, landing gesture, idle behaviours on that page (e.g. Logs: reads a scroll, Permissions: holds a stamp, Loops: watches a timer), max one micro-joke per visit for funny persona only.
6. Sounds: wing whoosh on take-off/landing and one landing "chirp" from the OWL-3/OWL-4 pack, barely audible: default volume ≤ 0.15 of system, low-pass soft, no sound if the window is hidden, Quiet mode, or within 10 s of the previous owl sound; master toggle and slider in Settings → «Совы» → «Звуки».
7. Owl menu (W92) opens under whichever owl is currently perched.

## Settings (all persisted, migration with defaults)
mode (single/rotation/random), main owl, per-section pins, greeting bubble on/off, flight speed (calm/normal), sounds on/off + volume, reduce motion override.

## Model routing
- Choreography + scenario table + perch rules: **model: opus** (strong) — Claude Opus lane after its pause ends (02.11 11:00) or Codex plan lane before that.
- Engine (registry, assignment, flight controller, perches, settings): **исп: Cursor (lane K) · model: composer**, after W91 and OWL-3/4.
- QA list: haiku/cheap model.

## PASS
Unit tests: assignment in all modes (incl. N=4,5 owls, no repeat in random), perch fallback, cancellation on fast switching, settings migration. Browser check: switching 10 sections quickly leaves exactly one owl, no ghost, no overlap with controls, no sound in Quiet mode. Owner live test: walk through all sections, owls hand off left/right, sounds barely audible.

## Out of scope
New owl art (owner draws), landing site (separate), paid generation beyond OWL-3 caps.
