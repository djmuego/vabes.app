# W108 — Owl team "mini-intelligence": Director + per-owl state + interaction scenes + SFX pack (owner 01.11) — P1 after W107

## 1. Per-owl state (cheap, no LLM per frame)
`app/mascot/team/owl-state.mjs`: for each owl — mood (happy/angry/tired/bored/scared), energy 0–100, personality traits (from the hero passport: e.g. Vabes bossy, Ada busy+coffee, Byte nervous, Evi suspicious/retaliates, Sofa nerdy/teacher), relationships matrix (−3 rival … +3 friend), short memory (last 10 interactions, grudges decay ~10 min), cooldowns, current real task (lane binding W95).

## 2. Director (one scheduler for the whole team)
`app/mascot/team/director.mjs`, ticks every 2–5 s. Priority: owner alert/approval (W96) > real BOARD/loop events (work scenes) > owner returned/attention > idle humour. One multi-owl scene at a time; solo work loops may run in parallel. Mode gates: Аврал = work only; Ночь = sleep; Перерыв = more humour. Frequency caps from W99 settings.

## 3. Interaction scenes = scripts with roles
Scene = {id, roles: actor/target/audience, preconditions (moods, relationship, distance, mode), steps, outcomes}. Verbs v1: throw (paper/drone/hand), poke, gossip, high-five, help-with-task, steal-snack, prank, argue, comfort, celebrate, race-to-console, show-off.
Reactions are chosen by the target's personality + mood + relationship: e.g. hit → Byte cries / Evi retaliates / Ada ignores and keeps typing / Sofa complains to the leader → leader yells or calms. Chains of max 3 links, then cooldown. Projectiles hit whoever is on the path (simple line test) → "someone got caught by accident" reactions.
Each scene changes state (mood/relationship) so behaviour evolves through the day.

## 4. Optional LLM sprinkles (off by default)
Every ≥15 min (or on owner click) a cheap model writes a ≤4-line funny exchange from real context (what the lanes did); cached; text bubbles only; never during alerts. Budget cap in Settings.

## 5. Sound pack (generate once, store in repo)
- Common SFX ~30: footsteps, whoosh, jetpack, drone buzz, bonk, splat, boing, click-on (head back), alarm, siren, keyboard burst, lever, bell, printer, coffee pour, fire, extinguisher, gas-mask breathing, fart (kids mode off), confetti pop, magic sparkle, sad trombone, laugh-track tiny, gulp, sneeze.
- Owl babble: ONE set of ~10 emotional gibberish clips (happy, angry, laugh, cry, scared, surprised, sleepy, mumble, call, yell) → each owl gets its own timbre by offline pitch/formant shift (ffmpeg rubberband) — saves credits vs generating 8×10 clips.
- Provider: Higgsfield audio or ElevenLabs Sound Effects — check cost with the free preflight first, owner approves the total before generation; volume ≤0.12, all clips ≤1.5 s, normalized; quiet/night = muted.

## 6. Order
W107 Vabes in app → Codex finishes 7 owls as cut-out runtimes (same rig format) → multi-owl stage layout (W102 perches) → Director v1 + 10 interaction scenes → SFX pack (after owner OK on cost) → LLM sprinkles (optional).
PASS: fixture replay of a BOARD day produces varied but capped scenes; no scene during alerts; CPU ≤ budget with 5 owls (pause off-screen); owner live test "смешно, не мешает".
