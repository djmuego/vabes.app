# W110 — Owl team scenario bible: 5 heroes + 3 kids, skills, interactions, events, rig contract (owner 01.11) — design canon

Reference rig/engine: brand/agents/chibi-team-v01/01-vabes/runtime (VabesPuppet, ~105 actions). Both families (Мультяшные / Кибер-команда) use the SAME names, characters, voices and behaviour; only skins differ. Roster = brand/agents/team-registry-v01.json.

## 1. Cast, size, skills
| Hero | Group | Size | Job (real lane binding) | Character | Signature actions (unique) | Never does |
|---|---|---|---|---|---|---|
| **Vabes** (V) | main, boss | 100% | Architect & product — architect lane, owner chat, decisions | proud, loud, secretly kind; talks to the owner | yell-at-all, praise-all (medals), calm-down, whip (cartoon), boast-team, decision stamp, V-mode, throw a teammate's drone, rocket backpack, call the owner (megaphone/flag/bazooka/head-pop) | cry in front of the team (only alone), menial chores |
| **Bid** | main | 95% | Engineering & DevOps — builds, releases, servers | calm mechanic, loves buttons | server rack, lever, dials, deploy button 3-2-1, cable from the suit, extinguisher, wrench | paperwork |
| **Ada** | main | 95% | Development & tools — implementer lanes | always busy, coffee addict, ignores pranks | holo keyboard bursts, finger-tap console, coffee machine overflow, puzzle "branches merged" | sleep before the task is done |
| **Ori** | main | 95% | Plans & orchestration — queues, scheduling | organiser, clipboard, bossy-junior (wants Vabes' crown) | radar, task scrolls juggling, pull rope (meeting bell), crown try-on | fight physically |
| **Evi** | main | 95% | Review & security — verdicts, secrets checks | suspicious, scans everyone, retaliates | scanner beam, microscope, magnet bug removal, shield block, GO/NO-GO stamp | laugh at bugs |
| **Sofa** | kid | 60% | Docs & knowledge (helps rarely) | nerd librarian, sleeps on books | holo book lecture, printer reports, "shh!" to noisy ones | heavy work |
| **Pip** | kid | 60% | Tests & on-call (helps rarely) | chaotic, memes & snacks, panics on red tests | selfie, inbox juggling, steals cookies, runs around with alarm | anything serious for long |
| **Patch** | kid | 60% | Debug & integrations (helps rarely) | duct-tape master, fixes what works | duct tape "temporary fix", hands tools, plug/reset button | reading docs |
Shared by everyone: idle (breathe, blink, look both sides, head 180°), walk/hop/dance/spin, talk with hands + beak, laugh/cry/love/dizzy/shock/evil laugh, eat/drink, sleep with mask, 4 facing directions, fly (foot jets) and be carried by the drone, phone/tablet/antenna, throw paper/plane, finger shots/throwable hand, react to impulses by colour, look at the mouse.
Kids appear in work scenes only when > 5 lanes are busy; otherwise comic relief.

## 2. Places on the main screen
Centre nest = Vabes + console. 4 perches = Bid, Ada, Ori, Evi (W102). Kids' "bench" under the nest. Snack corner (bottom-left): coffee machine + cookie jar. Sleeping corner (bottom-right): hammocks/masks. Menu perch (top-right) for flights. Cable hub behind the nest: cables from project/lane cards come to the owls' backs (back-link scene).

## 3. Event → scene matrix (real events only)
| Real event | Scene |
|---|---|
| New task (CLAIM/queue) | impulse comet into the receiver's head antenna; Ori unrolls the scroll, hands it to the lane owl |
| Commit / READY | Ada types burst → rolls scroll → flies it to Evi (handoff) |
| Review GO | Evi stamps green, high-five with Ada; Vabes nods |
| Review NO-GO | Evi shows the verdict, Ada argues (2 bubbles), Vabes raises a hand → calm; repeated NO-GO → Vabes comic yell, Patch offers duct tape |
| Tests running / pass / fail | Pip holds stopwatch / everybody cheers / Pip runs with siren, all gasp, Patch tapes the console |
| Decision (architect/owner) | Vabes presses the gold button, stamp OK, gold signal to all |
| Release candidate | Bid carries a box to the nest, deploy button 3-2-1, rocket |
| Sub-agent start/finish | parent hatches an egg → owlet; finish → owlet flies back |
| Limit warning | antenna orange pulses, all sit down, Bid shows battery low; Vabes: "pause" |
| Error/incident | fire on a server card → Bid extinguisher; Evi scans |
| Owner returns (input after ≥8 s idle) | everyone turns to the screen, Vabes "Oh! You're back!", kids wave |
| Owner idle long while approval pending | Vabes calls: megaphone → flag → both arms → head-pop → confetti bazooka (escalation, 1 per 25 s) |
| Mouse moves | heads follow the cursor; kids sometimes chase it |
| Night / Quiet | masks on, sleeping corner, no sound |
| Long idle (no events) | humour scenes below |

## 4. Humour scenes by cast size (idle / Normal / Relax only)
Solo: yawn+mask nap, sneeze feathers, selfie, music headphones, dumbbell, magic 8-ball, mumble.
Duo: paper plane boomerang (thrower hit by own plane); cookie theft + chase (Pip vs Ada, Ada doesn't look up); gossip behind Vabes (turns → they pretend to work); Ori tries Vabes' crown; Evi scans Patch → finds duct tape everywhere; Bid pulls lever → lights Pip's tail (spark), Pip jumps.
Trio: kids' conga line; Sofa "shh!" to Pip and Patch; Patch tapes Pip to the bench; Ada/Bid/Evi pizza share (who gets the last slice — Evi scans it).
Quartet: "team photo" — everyone poses, Pip photobombs; drone tag (Vabes throws drone, it ricochets through 3 owls); umbrella under bug rain (one umbrella, four owls squeezing).
Whole team: dance break; morning line-up with night summary; Vabes yells at everyone one by one, then praises with medals; fire drill (everyone runs, Bid extinguishes).
Caring: Ada brings coffee to a tired owl; Sofa covers a sleeping kid with a blanket; Bid fixes Patch's hand after a hand-throw; Evi helps a dizzy owl.
Eating: coffee machine (overflow), pizza delivered by drone, worms as rewards (Vabes gives worms for GO), cookies jar raids.
Accidental contact: projectiles hit whoever is on the path → reaction by character (Ada ignores, Evi retaliates, Pip cries, Patch tapes the bump, Sofa complains to Vabes).
Caps: one multi-owl scene at a time, ≤8 s, gap 45/90/180 s, alerts interrupt instantly; kids mode removes fart/whip/bazooka.

## 5. Rig contract (do it right once — no new art per motion later)
For EVERY hero, Codex produces in brand/agents/chibi-team-v01/<id>/:
1. master.png (front, A-pose, plain bg, even light) + turnaround (front/side/back/3-4) — same proportions as Vabes.
2. extra sheets once: beak open/closed, eyes closed/half/happy, hand open/fist (both sides), mouth for talking (2 shapes).
3. Cut-out runtime with identical part names and pivots: head (+4 views), body, armL/R, handL/R, legL/R, tail (new), eyelids, beak lower part (new, replaces overlay), full-body side/back sprites; sockets: handL/R, headTop (antenna), back (jetpack/cables), chest (emblem glow).
4. rig.json validator: same keys for all heroes; engine reads per-hero scale (kids 0.6).
Missing today vs Vabes v1: separate lower beak, fist/open hands, tail. Add them in this pass so all future scenes reuse parts.

## 6. Audio layers (separate pass, see W108)
A) minion-style babble per owl (happy/angry/laugh/cry/scared/surprised/sleepy/mumble/call/yell), one base set + pitch/formant per owl; B) quiet human phrases RU/EN between owls (hate/praise/jokes, ≤2 s, phrase bank, generated once); C) SFX ~30. Vabes speaks to the owner with the real voice (TTS). All quiet; night muted.

## 7. Order (tomorrow after 11:00)
Codex: owls 2–8 assets per §5 → Cursor: runtimes + multi-owl stage (perches) → Director v1 (W108) with §3 events and 10 scenes from §4 → audio pass → owner live test; adjust after using.


## Owner follow-up 2026-11-01 — shared identity and Teacher context

This section supersedes conflicting earlier personality/voice statements above. Follow the current eight-hero registry, not the historical five-character edition. Names stay Latin in every display locale. Sofa is the twins' older sister. One personality, voice identity and line bank serve 2D/3D; no skin multiplier and no new agent workers.

The text/data packet is at docs/characters/BIBLE.md, VOLUME-2.md and REPORT.md; machine data at docs/characters/cast.json, data/voice/{lines.jsonl,owlish.json,scenes.json,events-map.json,voice-casting.json,teaching-playbooks.json,budget.json,generation-manifest.json} and data/tamagotchi/. There are 320 bilingual semantic lines (181 Vabes), 64 teacher lines, 8 greetings, 240 written babble concepts, 20 two-variant scenes and 12 teaching topics. This is not an audio or runtime readiness claim. Existing local greeting samples are a separate artifact, not final auditioned casting.

Two manner choices (calm-witty/comic-team) are independent from Teacher context, intensity, volume, language, audience and existing calm/balanced/active or on/quiet/off settings. Mentor context pauses decorative banter, points to a concrete issue, explains one next step and lets the learner try. Age/experience changes explanation depth, not truthfulness. Do not force Ada to work without sleep or make juniors incapable of useful work. Strong comedy remains possible without humiliating the learner.

Event mappings explicitly distinguish observed fields, missing validated adapters and proposed UI hooks. A REVIEW event is not GO; new commit is not tests passed; an iteration cap is not provider quota. Scene turn.hero owns the referenced line; suppress duplicate generic event announcements while a scene owns playback. Decorative props never command agents. Preserve the owner's critical-wake preferences and saved quiet settings.

Offline playback of known masters is free of new generation, but unknown text still needs chosen synthesis or text-only fallback. ElevenLabs is TTS, not the reasoning/knowledge model. No automatic cache-miss spending. No batch generation before text/casting/cost approval; generation-manifest currently forbids it. Next bounded implementation uses existing Cursor K after its current claim, with fake event sources and one shared audio queue; no server restart, publication or new workers authorized by this packet.
