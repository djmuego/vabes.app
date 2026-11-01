# W99 — Owl team scenes: minion-style banter, quarrels, pranks, the boss calming everyone (owner 01.11) — P1, near future

Builds on W95 (roles), W97 (team layout, voices, phrase bank). Goal: more humour; the owls on the main screen behave like a funny little crew (minions vibe), but never block work or annoy.

## Scene engine
- `app/mascot/scenes.mjs`: scene = id, cast (roles), trigger (idle | real event), steps (gesture, move, bubble text id, sound id, duration), cooldown, weight, persona filter (funny/cheeky get more, stern gets none).
- Scheduler: at most one scene on screen; idle scenes only when nobody needs the owner and no alert bubble (W96) is open; min gap 90 s (setting: rare / normal / lively = 180 / 90 / 45 s); scene ≤8 s; any alert interrupts the scene instantly.
- Speech: "owl gibberish" (minion-like babble) from the phrase bank, very quiet; real words only in bubbles. Quiet/night (W91) → silent, slower, or off. Toggle in Settings → Совы → «Сценки».
- Real-event scenes use real data (verdict text, test result); idle scenes are pure fun, never pretend work is happening.

## Scene catalogue v1 (16 scenes; cast: A = main white owl/architect, B = builder, R = reviewer, T = tester, o = owlet)
| # | Scene | Trigger | What happens |
|---|---|---|---|
| 1 | Chatter | idle | B and R babble in gibberish, laugh, A rolls eyes |
| 2 | Gossip | idle | B whispers into R's ear, both glance at A, A turns — both pretend to work |
| 3 | Paper plane | idle | B throws a paper plane at T, it lands on T's head, T throws it back and misses |
| 4 | Snack theft | idle | R steals B's cookie/worm, B chases one hop, A blocks |
| 5 | Domino yawn | idle, evening | T yawns → R → B → A tries not to, yawns biggest |
| 6 | Dance break | idle, funny persona | B starts a tiny dance, others join one by one, A does one serious nod-dance |
| 7 | Hide and seek | idle | T hides behind a card, R searches, finds — "ку-ку!" |
| 8 | Who's the boss | idle | B puts on A's tiny crown, A clears throat, B gives it back |
| 9 | Argument over code | real: NO-GO verdict | R shows a scroll with the verdict line, B argues (bubbles), A raises a wing — both calm down |
| 10 | Boss yells (comic) | real: repeated NO-GO / error | A puffs up, short comic "УХ!" bubble, everyone freezes, then works faster |
| 11 | High five | real: GO / tests PASS | B and R high-five, T throws confetti, A nods |
| 12 | Handoff | real: READY FOR REVIEW | B passes the scroll to R with a bow |
| 13 | Test drama | real: tests running | T holds a stopwatch, others lean in; fail → everyone gasps, pass → cheer |
| 14 | Owlet hatch | real: sub-agent starts | parent owl hatches an owlet, others wave hello; done → owlet flies back, gets a pat |
| 15 | Limit alarm | real: quota near limit | T points at a fuel gauge, A calmly says "спокойно, пауза", all sit down |
| 16 | Good morning | real: owner returns | all line up, A steps forward with the night summary scroll |
Later packs: holiday scenes, owner's birthday, new-owl welcome ceremony when a new owl is added.

## Humour guardrails
Kid-safe: no insults, no violence beyond cartoon slapstick (paper plane, cookie, confetti); "yelling" is comic and short; no mocking the owner; critical alerts are never joked about (CRITICAL stays plain, owl-persona rule).

## Routing / PASS
- Scene writing + choreography: strong model (opus); idle-scene text can be drafted by Cursor, reviewed by architect.
- Engine + first 6 scenes (1, 3, 9, 11, 12, 14): Cursor K after W97-A layout.
- PASS: scheduler tests (gap, interrupt by alert, quiet mode, persona filter, real-event scenes only on real events); browser check: a scene plays without overlapping cards or the alert bubble; owner live test — "смешно и не раздражает".
