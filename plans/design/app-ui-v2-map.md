# Vabes app UI v2 — source-backed screen and token map

Status: design handoff for Cursor; no application source or running UI changed. Reference source: `site-v2/src/v2.css` (site v2 design system) and current `app/index.html` (screen inventory and existing semantic states). This map specifies visual reuse, not a new site structure inside the app.

## Design contract

- Use site v2's warm light / near-black dark surfaces, restrained glass, rounded panels, Inter and JetBrains Mono. The app remains information-dense: keep its existing navigation, data hierarchy, task controls and customer workflows.
- Add a small shared token source at `app/styles/tokens.css`, plus a deterministic copy/validation step that imports the same token values from `site-v2/src/v2.css`. Do not independently tune a second palette in screen CSS. Preserve existing site tokens and the app's semantic status variables.
- Decorative accent mapping: site `--gold` / `--gold-2` -> app brand/action and selected navigation; `--cyan` -> informational accent and secondary chart series; `--lilac` / `--blue` -> secondary identity/series accents only. Keep app semantic `--ok`, warning and error colors bound to state meaning. Green healthy/run states remain green; red remains an explicit error/stop state. Do not map brand gold or red onto success/failure without a semantic reason.
- Keep the app owl's natural gold artwork intact. Glass is a surface treatment for the top shell, menus and overlays, not a translucent treatment over dense tables or critical text.
- Preserve local control/API behavior, keyboard semantics, visible focus, accessible RU/EN labels, current navigation IDs and all owner shell patches (SIDEBAR-DOCK and BATCH_UI). This is a visual layer only; no control behavior, provider, permission or runtime changes are implied.

## Token mapping

Canonical values are copied from the matching `:root,[data-theme=dark]` and `[data-theme=light]` blocks in `site-v2/src/v2.css`. Keep source names where possible; map app legacy names in the shared token file rather than changing every selector in one pass.

| Token group | Site source | App v2 use | Constraint |
|---|---|---|---|
| Base surfaces | `--bg`, `--bg-2`, `--bg-3` | app page, secondary region, raised card | Preserve both theme values verbatim. |
| Glass | `--glass`, `--glass-2`, `--glass-3` | header/menu/overlay surfaces | Never use for dense data surfaces where contrast drops. |
| Lines | `--line`, `--line-2` | separators, card borders, focus-adjacent boundaries | Keep theme-specific alpha values verbatim. |
| Text | `--text`, `--muted`, `--dim` | primary, secondary and tertiary text | Do not use dim text for required status or control labels. |
| Accent | `--gold`, `--gold-2`, `--gold-3`, `--cyan`, `--lilac`, `--blue` | brand selection, informational emphasis and chart/identity distinctions | Never replace semantic run/stop/guard colors. |
| Semantic colors | `--green`, `--amber`, `--red` | app success, warning and error only where meanings match | Existing action-state tokens remain authoritative; verify all states in both themes. |
| Shape/depth | `--shadow`, source radii and card styles | menus, cards, dialog and overlay depth | Use source shadow; define app aliases for the exact radii actually used by site components. Do not invent a radius scale before inventory. |
| Type | Inter variable; JetBrains Mono 400 | UI copy and IDs/code/telemetry | Preserve app's dense baseline; use Inter for prose/control labels and Mono only for technical values. Load local licensed assets already in `app/fonts` where compatible. |
| Spacing | site component paddings/gaps and `clamp()` values | app spacing aliases for shell/card/control groups | Derive named steps from measured site declarations; record the source declaration in the copy validator. Do not scale all app spacing to landing-page hero spacing. |

Site dark values include `--bg:#0a0b0e`, `--bg-2:#0f1115`, `--bg-3:#14161b`, `--text:#f3f0ea`, `--muted:#a9a59d`, `--gold:#dfc79f`, `--cyan:#7fe6f5`; light values include `--bg:#f6f4ef`, `--bg-2:#efece6`, `--bg-3:#e8e4dc`, `--text:#15130f`, `--muted:#5b5750`, `--gold:#8d6a38`, `--cyan:#0a8fa3`. The full source blocks remain canonical; this abbreviated list is a review aid, not a second source of truth.

## Screen-to-reference map

Current application screens are the `.page` sections in `app/index.html`. Site references below identify the reusable visual grammar, not literal content or layout transplantation.

| App screen / stable ID | Site v2 component reference | Mapping and boundary |
|---|---|---|
| Home — `#s-home`, `#homeCanvas` | `.hero`, `.hero-stage`, `.hero-owl-wrap`, `.speech`, `.section` | Use the site's calm layered background, generous but bounded hero spacing and restrained gold. Keep the app's real Home controls, four-perch work already being implemented under W94, one chat/audio owner, real status, and existing orbit/card connections. Do not transplant landing-page copy or add decorative fake activity. |
| Overview — `#s-overview`, `#neck`, `#tiles`, `#ovProjects` | `.section-head`, `.atelier` panel framing, `.callout` only for brief highlights | Apply site heading hierarchy and card surface/border. Keep project status, counts, source meaning and density. No floating decorative callouts for operational facts. |
| Decisions — `#s-decisions`, `#own` | `.speech` for a short decision prompt; site button and focus styles | Use a clear question card, visibly distinct choices and primary action. Preserve response semantics, accessible choice labels and pending/resolved authority state. |
| Cycles — `#s-lanes`, `#projects`, `#filters`, `#metrics`, `#gloss` | `.atelier` card boundary and site chip/button grammar | Style lane/project cards, filters and glossary with shared surfaces and tokens. Keep GO/STOP/HOLD, protected stops, per-run controls and project actions semantic and unchanged. Dense status rows do not become floating glass. |
| Alerts and protection — `#s-alerts`, `#alBody`, `#guardBox` | site callout shape only, with explicit status icon/text | Use restrained panel hierarchy. Keep red/yellow/neutral states distinguishable by text and icon as well as color; do not soften or hide guard/HOLD state. |
| Work archive — `#s-archive`, `#abar`, `#astats`, `#achart`, `#atable` | `.section-head`, site surface/border and chart accent vocabulary | Reuse date/project/model control styling and legible chart colors. Preserve exact filtered population, unknowns, date boundaries and export behavior; no cosmetic-only filter. |
| Tokens — `#s-tokens`, `#tkbar`, `#tkBody` | site metric/eyebrow and card hierarchy | Use gold for product identity, cyan/lilac only as distinguishable series. Preserve measured/estimated/unknown labels, source coverage and API-equivalent cost separation. |
| Logs — `#s-logs`, `#logsBox` | site section heading, subdued explanatory copy and inset surfaces | Keep log body readable and technical identifiers in Mono; preserve redaction and existing log actions. No landing-page animation behind log content. |
| Pult — `#s-pult`, `#pultBox` | site button/chip grammar with status-aware treatment | Keep exact-lane choices, per-run scope and current stop protections obvious. Do not imply bulk vendor/project dispatch. Controls and server validation are out of this design change. |
| Settings — `#s-settings`, `#settingsSubnav`, `#settingsContent` | site nav active state and `.atelier`-like panel boundary | Apply site active/hover/focus treatment to the existing tablist and settings cards. Retain tab keyboard behavior, drafts, RU/EN copy and current categories. |
| Settings: General — `#settings-panel-general` | site form controls and section headings | Clear control-label/help hierarchy; keep values and save semantics unchanged. |
| Settings: Owl behavior — `#settings-panel-owl` | `.speech` and form-control grammar | Use a contained appearance/behavior preview; preserve motion, quiet, reduced-motion and audio preferences. |
| Settings: Voice and brain — `#settings-panel-voice` | site card and status badge grammar | Preserve truthful provider, availability and voice status; never imply a live voice capability from styling. |
| Settings: Appearance — `#settings-panel-appearance` | theme switch and color-swatch grammar | Present dark/light choices using actual token previews; do not recolor the owl art or semantic statuses. |
| Settings: Sounds — `#settings-panel-sounds` | site audio-control/form grammar | Keep master enable, volume and flight sound controls readable; visual work must not play audio or change settings. |
| Settings: Reports/Telegram — `#settings-panel-telegram` | site form and status panel grammar | Distinguish configured, unavailable and planned states; no sending or report-scope behavior changes. |
| Settings: Architect policy — `#settings-panel-architect` | site policy card and warning callout grammar | Make policy hierarchy legible; protections retain explicit semantic status and cannot be styled as ordinary preferences. |
| Settings: Connections — `#settings-panel-connections` | site capability card grammar | Keep available vs planned labels explicit; no fake connector readiness. |
| Project creation/edit flows and overlays | site `.dock-menu` / `.speech` overlay shape; form controls | Use consistent dialog surface, focus ring and action hierarchy. Preserve validation, folder-picker and unsaved draft behavior. |
| Header and navigation shell (shared across screens) | `.nav-inner`, `.nav-links`, `.nav-tools` | Adapt the site's rounded, blurred shell to the current desktop sidebar and header. Preserve the owner-approved content-column dock offset, sidebar metrics, navigation and batch chooser. Do not replace the shell or reintroduce removed numeric shortcut/footer copy. |

## Build order and acceptance

1. Cursor inventories the current site token declarations, app legacy aliases and screen selectors; implements only `app/styles/tokens.css` and a deterministic token copy/validation script. Validation must fail on missing source tokens or changed expected declarations, and both themes must resolve every alias.
2. Add a feature-flagged `ui.v2` visual shell for header/navigation, with the current sidebar/BATCH_UI intact. Capture baseline and result at 1280 px and 1600 px, RU/EN and dark/light.
3. Convert one cohesive screen group per branch in this order: navigation/header; project/lane cards; buttons/chips/inputs; owl bubble/badges (coordinate W96); tables/logs; settings; modals. Each branch owns its exact files and leaves stable IDs and behavior intact.
4. For each screen group, capture before/after screenshots at 1280 px and 1600 px in RU/EN and dark/light. Check keyboard focus, no clipped controls, no horizontal page overflow, readable secondary text and WCAG AA contrast for text/control boundaries. Verify semantic green, amber, red and protected states independently.
5. A visual branch is source-complete only after its screenshots and token validation are reviewed. Runtime application, owner acceptance and public site changes are separate states. No main/deploy/restart is included in this handoff.

## Current evidence and exclusions

- Site source: `site-v2/src/v2.css` provides dark/light token blocks, Inter and JetBrains Mono declarations, `.nav-inner`, `.section`, `.hero`, `.speech`, `.atelier`, `.callout` and `.dock-menu` component grammar.
- App source: `app/index.html` contains the screen IDs listed above, a dark palette with separate `--ok`/warning/error semantics, existing sidebar/header shell, settings tablist and panel structure.
- The map does not assert that all site assets/fonts are present in an app runtime bundle, that every page has been visually audited, or that an app screen already uses site v2 tokens.
- Not included: code edits, runtime configuration, provider/permission work, owl asset generation, site redesign, server restart, merge or deployment.
