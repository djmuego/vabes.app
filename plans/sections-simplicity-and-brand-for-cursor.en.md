# SECTIONS-SIMPLE-BRAND (B3 + C1 + C2) — slice plan

Owner of spec: Vabes architect. Implementer K, reviewer C. Date: 2026-11-03. Starts after A1-1 and A3-1 are READY (loop engine first).
Scope: every section except Home. Untouchable (FREEZE-HOME): `#s-home`, map/Galaxy, owl, sphere, animations; `app/home-*.js`, `app/flow-home.js`, `app/cyber-*.js`, `app/display-wing-*.js`, `app/mascot/*`, `app/home-luna-scene-runtime.js`, `.business/galaxy`, `plans/galaxy-refactor`. Audit with quotes: `Obsidian/30 Интерфейс/Аудит простоты разделов — 03.11.md`.

## Shared facts
- `app/index.html` is 2.7 MB and is shared with the Home work. Every slice claims only the exact line ranges / selectors it touches and states them in the CLAIM line.
- Brand canon: `brand/tokens.css` (graphite surfaces, champagne accent, Inter Variable for UI, JetBrains Mono only for technical values), `brand/brandbook-ru.md` §fonts: "не превращаем рабочий интерфейс в сплошную терминальную стену".
- Logo: the landing page `site-v2/shell.mjs` `logo()` draws the same geometry as `brand/logos/logo-*.svg` (identical `d` paths; the landing uses viewBox 0 0 372 64). Canonical file for the board: `brand/logos/logo-platinum.svg` on dark surfaces, `logo-graphite.svg` on light; inline it with `fill="currentColor"`.
- Static CSS is served per explicit route in `app/monitor.mjs` (see `/dashboard-site-v2.css`, line ~1007). A new file needs one new route -> takes effect only after a restart through the restart gate.

## Slices (one claim each, worktree only)
| Slice | Result | Files | Proof |
|---|---|---|---|
| C0 sections.css | Move CSS rules that select only non-Home sections (`#s-decisions`, `#s-alerts`, `#s-overview`, `#s-lanes`, `#s-archive`, `#s-tokens`, `#s-logs`, `#s-pult`, `#s-settings`, header/nav rules not used by Home) from `app/index.html` to `app/sections.css`; add `<link>` and a monitor route mirroring `/dashboard-site-v2.css`. Pure move, zero visual change. | `app/sections.css` (new), `app/index.html` (style block ranges only), `app/monitor.mjs` (one route) | Test: every moved selector exists once in sections.css and zero times in index.html; Home selectors untouched (diff guard on `#s-home`); computed-style snapshot of 10 elements per section before/after equal. Screens 1440/1024 before/after. |
| C1 logo link | Header shows the owl logo (inline SVG from `brand/logos/logo-platinum.svg`, `currentColor`) inside `<a class="brand-link" href="#home" aria-label="Vabes — на главную">`; visible keyboard focus ring (2 px champagne, offset 2 px); keep `#mobileMenu` and `.brand-perch` intact. | `app/index.html` header block, `app/sections.css` | Test: link exists, has aria-label and href, focusable by Tab, `.brand-perch` DOM unchanged. Screens. |
| C2-a icons | Replace nav symbols `⌘ ◇ △ ◉ ▦ ▤ ◍ ≡ ☷ ⚙` and card glyphs (`⌃ ⏻ ◍`) with one inline SVG icon set (stroke 1.5, 20 px, `currentColor`), stored in one module. No external CDN. | nav/header blocks, `app/section-icons.js` (new) | Test: no listed glyph remains outside Home; every icon has `aria-hidden` and the button keeps a text label. |
| C2-b type | Monospace only in Логи and inside «Подробнее» (`details`, `.tech`). Everything else Inter via tokens; spacing scale 4/8/12/16/24/32. | `app/sections.css` | Test: computed font-family check over non-Home sections — monospace only inside `#s-logs` / `.tech` / `details`. |
| C2-c calm surfaces | Fewer borders and chips: cards use surface contrast instead of 1 px borders; one chip style for status (the 5 states); max one accent per card. | `app/sections.css` | Screens 1440/1024; contrast WCAG AA check on text tokens. |
| B3-1…B3-9 | One section per slice in the audit order: Решения, Циклы, Обзор (after A5 UTF-8), Тревоги, Пульт, Токены, Логи, Архив, Настройки. Apply B2 rules; technical text moves under «Подробнее»; no function removed. | that section's markup/renderer + sections.css | Before/after screens 1440 and 1024; word count of the section before/after; list of functions checked still present. |

## B2 rules (acceptance for every B3 slice)
One main idea per card. Status = one word + color, five states only: работает / ждёт / пауза / лимит / нужна помощь. Numbers instead of phrases. IDs, SHA, paths, raw logs only under «Подробнее». Status line <= 8 words. Plain Russian; agent English only under «Подробнее». Empty state = plain «пусто» + one action.

## Light vs dark
Brand tokens are dark graphite. "Светлая премиальная подача" is implemented as an airy layout (fewer frames, more spacing), plus an optional light token set `[data-theme="light"]` (graphite logo, same 5 status colors) in C2-c. Default theme stays as in the brandbook until the chief architect changes the brand canon.

## Out of scope
Home, owl, map; server logic beyond the one CSS route; caps, guard, auth; restarts outside the gate.
