# W106 — Owl action library: shared actions for every hero + unique leader actions + 4 facing directions (owner 01.11)

Reference implementation: brand/agents/chibi-team-v01/01-vabes/demo-2d/vabes-hero-2d-demo.html (2D cut-out puppet of Vabes from master.png + turnaround.png).

## Rig per hero (same for all 8: Vabes, Ada, Byte, Evi, Sofa, A, P, P)
Parts: head (front + 3/4 + side + back views from turnaround), body, armL/armR, handL/handR (wrist taps), legL/legR, eyelids; full-body sprites for facing right/left (side, mirrored) and back. Bubbles = emoji + short English (universal RU/EN).

## Shared actions (every hero)
idle breathing/blink/look both sides; walk; hop; wave (wrist, not elbow); work at desk console (alternating finger taps); impulses with colour reactions (green OK, red error, gold approved, blue received); lever; rope + bell; cable from the suit + battery charge; deploy button 3-2-1 + rocket; dials; server rack switches; scanner; phone; holo tablet; antenna ping; coffee; worm reward; candy pass along a line; sneeze feathers; nap/lie down + wake half-asleep; dance; shrug; spin; patrol; throw paper ball / paper plane boomerang; finger shots / throwable hand with impact (flash + stars + 😵 on the target); 180° owl head turn; turn to 4 directions (front, right, back, left) with direction-specific mini-scenes; talk with hands (explain gestures + head bob + quiet chirps); fly with arms + foot thrusters to the menu and back.

## Leader-only (Vabes)
yell at the team one by one; praise all; calm everyone down; whip crack (cartoon); throw a teammate's drone at a neighbour; boast about the team (spotlight, introduces each member); V-mode power-up.

## Next
Each other hero gets 2–4 unique actions by profession (Ada: code storm on the forearm keyboard; Byte: stopwatch panic; Evi: shield block + scan beam; Sofa: holo book lecture). Port the puppet engine into the app widget after owner OK; events from BOARD drive the actions.
