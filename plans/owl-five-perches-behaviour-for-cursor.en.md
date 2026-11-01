# W102 — Five owls, four perches, full behaviour matrix (owner decision 01.11) — supersedes the roster part of W101

## Owner decision
- Team = **5 owls**: 1 in the centre + 4 around. Each owl gets its own specialty and (tomorrow) its own styling by the owner.
- **4 perches (branches)** around the centre; owls may sit on any perch depending on the scenario, so the layout changes with the work.
- Behaviour must react to real events: solo, pairs, group.

## Roster (architect assumption — the owner may swap names/roles when he styles the owls)
| Owl | Seat | Specialty (merged IT roles) | Bound to real lanes/events |
|---|---|---|---|
| Sofa (white, main) | centre, own nest | Architect + product/analyst: plans, specs, decisions, research | architect lane C/O, owner chat, ARCHITECT DECISION |
| Cybra | perch | Developer + DevOps/release: code, builds, candidates, deploy prep | Cursor K, Codex implement, release/* |
| Perla | perch | Reviewer + security: code review, secrets/dependency/permission audit | REVIEW lines, security checks |
| Owl 4 (new art) | perch | QA + on-call: tests, smoke, logs, incidents, support | test runs, gates, guard alerts, log watcher |
| Owl 5 (new art) | perch | Docs & knowledge + visual QA: Obsidian, docs, changelog, reports, screenshots | doc/LINT lanes, reports, visual checks |
Owlets = sub-agents of any owl (W95). New hires later = registry entries; the layout grows from 4 perches to 6/8 symmetrically.

## Layout
- Centre nest (Sofa, larger). Perches P1 top-left, P2 top-right, P3 bottom-left, P4 bottom-right, symmetric around the nest; each perch is a small branch connected to the nest and to the cards it serves by the W96 B-3 lines.
- A perch holds 1 owl normally, 2 owls for a pair scene; owlets sit on a twig at the parent's perch.
- Default seating: Cybra P1, Perla P2, Owl 4 P3, Owl 5 P4. Seating changes are flights (W94 rules: curve, wing flaps on landing, no ghost, ≤1.2 s, interruptible).

## Behaviour matrix (real events → solo / pair / group)
| Event (real source) | Solo | Pair | Group |
|---|---|---|---|
| Task taken (CLAIM) | owner owl of the lane puts on "work mode" (typing) | — | Sofa sends a cyan signal to it |
| Commit / READY FOR REVIEW | developer rolls a scroll | Cybra flies to Perla's perch, hands the scroll, bows, flies back | — |
| REVIEW GO | — | Perla stamps green, high five with Cybra | others glance and nod |
| REVIEW NO-GO | — | Perla shows the verdict line, Cybra argues (2 bubbles) | Sofa raises a wing — both calm down; repeated NO-GO → comic "УХ!" |
| Tests running / pass / fail | Owl 4 holds a stopwatch / cheers / facepalms | Owl 4 and the developer lean over the result | all gasp on fail, cheer on pass |
| Architect decision | Sofa stamps gold | — | all turn to the nest and nod |
| Owner GO in the bubble (W96) | Sofa bows to the owner | — | small confetti at the nest |
| Limit warning / STOP / HOLD | Owl 4 points at a gauge | — | everyone sits down, dims; Sofa: "спокойно, пауза" |
| Incident / error in logs | Owl 4 rings a tiny bell, flies to the lane's card | Owl 4 + developer inspect | — |
| Docs / report written / LINT | Owl 5 writes in a book, places it on the shelf | Owl 5 interviews Sofa (notes) | — |
| Sub-agent start/finish | parent hatches/collects an owlet | — | others wave |
| Release candidate built | Cybra carries a box to the centre | Cybra + Owl 4 check it | all gather around the nest (temporary seating) |
| Owner returns / morning | — | — | all line up on perches, Sofa presents the night summary |
| Idle (no events, Normal/Relax mode) | preen, nap, look around | W99 scenes: chatter, paper plane, snack theft, gossip, dance | domino yawn, hide and seek |
| Аврал mode | only work loops | handoffs only | no idle scenes |
| Night / Quiet | sleep poses | — | — |

## Rules
- One pair/group scene at a time; solo work animations can run in parallel for every busy owl.
- Real events have priority over idle scenes; alerts interrupt everything.
- Every gesture, scene and signal maps to an event ID (tests); unbound owls sit in the nest panel, not on perches.
- Sounds: W97 voices/phrase bank and W100 babble; quiet levels; nothing in Quiet/Night.

## Routing / PASS
- Matrix and choreography: strong model (opus) finalises step timings; owner styles the owls tomorrow.
- Cursor K: seating/perch engine + event→behaviour mapper (pure, fixtures) first; then renderer with W97-A/W100.
- PASS: fixture replay of a real BOARD night produces the expected seating changes and scenes; no overlap at 1280/1600/1920; owner live test.
