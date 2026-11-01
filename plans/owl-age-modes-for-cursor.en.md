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
