# BRAND-TEXT-PULT — replace owl-as-identity copy

Status: NEEDS BUILD. Owner-approved scope recorded in `.dispatch/runtime-task-index.json` (`BRAND-TEXT-PULT`) and BOARD `HERO-CANON` (2026-11-04). Implementer: Cursor K. Reviewer: C. This is a text-only exception to the frozen old Home map; source integration remains subject to the owner window and PRIMARY-DRIFT GUARD.

## Goal

Replace only visible copy that presents “Сова” as the identity of the product, desktop hero, or available hero roster. Vabes is the lead hero/product; an owl is one changeable appearance. Keep language appropriate to the named control and preserve all product behavior.

Approved examples from the owner decision:

| Current visible text | Replacement |
|---|---|
| `Агенты строят. Сова следит.` | `Агенты строят. Vabes следит.` |
| `Сова на рабочем столе` | `Герой на рабочем столе` |
| `Сова скрыта` | `Герой скрыт` |
| `Свободные совы` | `Свободные герои` |

For English UI, translate the same identity distinction naturally; do not mechanically replace every occurrence of “owl”. Keep a small old → new inventory in the READY note, including RU/EN text, exact file and line/component.

## Bounded workflow and ownership

1. Search current owned source surfaces for the four approved strings and their English equivalents. Candidate surfaces named by the owner: `app/index.html`, `app/flow-home.js`, `app/home-*.js`, `app/owl-chat.js`, and widget sources. Record exact hits before editing. Do not search-and-replace across all files.
2. Check the active claim and each target's current primary SHA against the integration base. If a target differs, record `DRIFT <path>` and leave it untouched until its owner resolves it. Never transplant an older full `app/index.html` snapshot.
3. Make only approved visible RU/EN string changes for hits in the bounded inventory. Preserve technical `Owl` identifiers, file names, protocols, IDs, appearance-specific references (for example, a particular owl skin), custom/user-provided names, and historical copy. No CSS, layout, behavior, accessibility behavior, assets, or unrelated wording changes.
4. Root/owner-window application is separate from the worktree patch. Apply only through the authorized owner window with PRIMARY-DRIFT GUARD; if no window is open, stop at READY with the exact integration handoff. Do not launch/restart the server or claim runtime/public delivery.

## Acceptance

- The four approved identity examples are absent from current targeted UI strings or have an explicit evidence-backed exception because the occurrence refers to a specific owl appearance rather than the Vabes hero system.
- RU and EN visible text and accessible names describe the hero/product consistently; no visible old line implies that the owl is the product identity.
- Search diff shows string-only edits limited to inventoried hits; technical identifiers, user custom names, skin-specific copy, and behavior remain byte-for-byte unchanged.
- READY evidence includes changed files, before/after inventory, exact HEAD SHA, diff check, and the guarded integration state. Runtime status is explicitly “not verified” until a later owner-window renderer check.

## Stop conditions

Stop and report the path if it is actively claimed, primary drift exists, the matching English copy is ambiguous, or a replacement would alter a character's specific skin identity. Do not resolve ambiguity by broadening the copy pass; leave that line for a separate decision.