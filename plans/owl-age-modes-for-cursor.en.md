# W104 — Age-adaptive owl behaviour: child / schoolkid / adult (owner 01.11) — P1

Owner: the owls adapt to the age of the customer using Vabes. Child → educational and fun; schoolkid → school language; adult → current behaviour.

## Settings
Settings → Совы → «Для кого»: **Ребёнок (6–10)** / **Школьник (11–17)** / **Взрослый** (default). Chosen explicitly in onboarding or settings; the app never guesses age. Store only the band, never a birth date. Changing to Child/School is protected by the owner PIN or the account owner (parent decides).

## What changes per band
| Aspect | Child | Schoolkid | Adult |
|---|---|---|---|
| Language | very short sentences, simple words, explains every term («тест — это проверка, что программа не сломалась») | school language, mini-lessons, analogies from school subjects | current persona styles |
| Personas allowed | polite, funny | polite, funny, cheeky-lite | all (polite, cheeky, street, funny, stern, neutral) |
| Humour | gentle, slapstick, praise | memes-lite, challenges | as chosen |
| Learning | "Знаешь ли ты?" cards after events, glossary with owl pictures | badges/quests ("починил первый баг"), short explanations of what agents did | off unless enabled |
| Alerts | plain and calm, always "позови взрослого" for money/access/limits | plain, explains why | current |
| Voice | slower (speed 0.9), warmer, kid phrase bank set | normal, school phrase set | current |
| Scenes (W99) | only kind scenes (no quarrels/yelling; "argument" becomes "they think together") | all except comic yelling | all |
| Restrictions | no external links, no payment screens, no permission/deploy buttons (show "попроси взрослого") | payments/permissions only with owner PIN | owner rights |

## Implementation
- `app/lib/owl-audience.mjs`: audience band → overrides for owl-persona (allowed personas, traits caps, line sets), scenes filter, voice hints, UI capability gates. Pure, tests.
- Phrase bank (W97/W98): separate kid/school variants for base phrases (generated once).
- Landing site: no age profiling; a small "Для детей и школьников" section later (marketing), same owls.
- Legal: children's data rules (COPPA/GDPR-K style) — no age data beyond the band, parental control; check before marketing to kids (owner/legal, deferred).

## Routing / PASS
Texts and scene filters: strong model (Codex) writes RU/EN line sets per band; Cursor builds owl-audience.mjs + settings + gates after W103 A/B. PASS: tests that Child never gets street/stern persona, quarrel scenes, payment or permission actions; snapshot of lines per band; owner live check.


## Owner clarification 2026-11-02 — Galaxy frontend scope

This amendment refines W104 rather than creating a second audience task. The owner wants age-adaptive explanations from children to adults and concise professional interaction for experts. Treat audience band, experience by topic, explanation depth, humor manner, voice language and intensity as independent settings. Adult novice and expert teenager are valid combinations. Mentor context can be enabled at any age.

For the map frontend, show an editable audience/profile choice during supported onboarding or settings. Prefer a band and skip option rather than collecting exact birth dates just for animation. Existing parent/account safeguards remain owned by the functional/account workstream; a style selection cannot grant tools or operational rights. The original 6–10/11–17/adult bands do not define an under-six flow; the owner's request for the youngest users leaves that product scope open for its responsible workstream.

Scope boundary: this Galaxy package owns frontend presentation and event adapters only. Another chat owns operational automation, account enforcement and any real subagent creation. See plans/galaxy-refactor/01-master.en.md and 03-motion-assets-audience.en.md. Tests use synthetic audience profiles and isolated events; no children's real conversations, model training or new paid speech generation is part of this amendment.

## Owner clarification 2026-11-10 — Farm threshold and account handoff

The farm's decorative hemp skin has an explicit20+ presentation threshold. Unknown or under20 viewers receive a sunflower instead, including cached per-project hemp preferences, the picker and its accessible preview. Do not infer20+ from the legacy `adult` band. Other safe plant preferences remain unchanged. The restricted appearance is not a real cultivation instruction or a source of project readiness.

Current integration is a self-declared local presentation preference in `hub/source/src/persistence/farmAudience.ts`, not verified identity or server-enforced asset protection. Store only `{version:1,band:'unknown'|'under20'|'20plus'}` at `vabes.hub.farm-audience.v1`; unknown/invalid values default to a regular flower. `farmAudienceFromAge` defines the19/20 boundary for a future profile projection. Both scene and inspector use the same resolver. Same-tab and cross-tab changes propagate without erasing saved project styles.

The owner explicitly assigned full registration/authentication, account/avatar/coding preferences and WebMoon licensing to chat `01a193a4-142f-7813-a76d-eae706e2552e` (Vabes — главная страница без прокрутки…). Account identity and license entitlements are separate. The recipient must audit whether real WebMoon SSO exists before choosing shared identity vs independent Vabes registration. No fake authorization or license success. Once a real account audience is available, replace the local presentation source and reset/recompute it on account switch/logout; preserve existing parental/account protection scope. This handoff does not claim the account implementation is complete.

