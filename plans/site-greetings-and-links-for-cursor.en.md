# W98 — Landing: Sofa's creative greetings (2 random variants, RU/EN, ElevenLabs, saved once) + broken-link sweep (owner 01.11) — P0 site

## G-1 Greetings (kids and adults visit — friendly, warm, no jargon)
On click Sofa plays ONE of two variants at random (never the same twice in a row). Text in the bubble = exact spoken text.
| ID | RU | EN |
|---|---|---|
| sofa-ru-1 / sofa-en-1 (team) | «Привет! Я Софа — сова из Vabes. Вместе с командой умных птиц мы делаем отличные программы. Расскажи идею — мы её построим!» | "Hi! I'm Sofa, the owl from Vabes. With my team of clever birds, we build brilliant software. Tell us your idea — we'll make it real!" |
| sofa-ru-2 / sofa-en-2 (from little to grown-up) | «Ух-ух! Я Софа из Vabes. От самых маленьких до самых взрослых — у каждого есть идея. Ты придумываешь, а мы, совы, строим!» | "Hoo-hoo! I'm Sofa from Vabes. From the littlest dreamer to the biggest boss — everyone has an idea. You dream it up, and we owls build it!" |
Cybra and Perla keep their current lines for now (one file each per language); same scheme later.

## G-2 Files, generated once
- Voice: Sofa's voice from W97 (female, warm, calm), one multilingual model for RU and EN.
- Output: `site-v2/assets/voice/sofa-ru-1.mp3`, `sofa-ru-2`, `sofa-en-1`, `sofa-en-2`, plus `cybra-ru/en`, `perla-ru/en` (8 files, ≈1,000 characters total). Record text, voiceId, model and sha256 in `site-v2/assets/voice/manifest.json`.
- Commit the mp3 files to the repo: never regenerated at build or runtime. Generator `--only-missing`; the key is read only by the local op, never printed.
- Site code: extend the build regex and `speak()` to accept `<owl>-<lang>-<n>.mp3` variants, pick randomly without repeating, and show the matching text from manifest/LINES. RU without a file = text only (already done); EN fallback = browser TTS.

## G-3 Broken links (P0): dock widget → «Тарифы» gives "page not found"
- Fix every dock-menu link and every internal link on all 30 pages (EN + RU) — tariffs/pricing, download, start, assistant, journal, legal.
- Add `site-v2/deploy/check-links.mjs` to the build: crawl dist, every internal href/src must resolve to a file (handle `/ru/` prefixes and anchors); the build fails on any 404. Also run it against the live site after deploy (verify-public).
- Check the dock menu in both languages and both themes, desktop and 390 px mobile.

## Routing / PASS
Cursor K, right after N2-1 and W96 B-1; deploy only on owner GO. PASS: link checker 0 errors; RU click plays sofa-ru-1 or -2 with matching text, no speechSynthesis in RU; repeated clicks alternate variants; no ElevenLabs call during build.
