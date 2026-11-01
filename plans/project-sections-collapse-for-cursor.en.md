# Compact project sections — owner request 2026-11-01

Task key: UI-PROJECT-COLLAPSE (reconcile with the canonical registry before assigning a numeric W ID). Priority P0 customer UI polish. Existing Cursor K implements; architect C reviews. Check current claims and completed branches first; isolated cursor/ui-project-collapse branch from loops-main. Do not overwrite concurrent shared sources.

## Behavior
On every application page that actually displays the shared project list or project groups, allow collapsing that section into one compact horizontal strip. Do not invent a project panel on pages that do not have one. Reuse the shared project component if present. Keep a clear label, project count, readable summary of activity/attention, an expand affordance and an accessible Add project action. Status must be conveyed with text/icon as well as color: the traffic-light indicator alone is insufficient. Preserve the existing project creation workflow; adding opens the actual flow, never a placeholder.

Expand restores the real project list and its current state without losing selection, filters, scroll position or active jobs. Persist the explicit user preference using existing settings conventions; default expanded for existing users unless an existing preference says otherwise. Distinguish collapsing the list from stopping, hiding or deleting projects. Do not collapse essential current-task details or urgent actionable messages with no remaining route to them.

Use a real button with aria-expanded/aria-controls, keyboard activation and visible focus. Test desktop and narrow mobile layouts; no clipped names or horizontal overflow. Short/long RU and EN labels should work. Respect reduced motion. Avoid another redesign, decorative animation or extra color system.

## Validation
Focused behavior test: expand/collapse, persisted choice, Add action available while collapsed, unchanged active project state and no control/process API calls from collapse. Visual evidence at desktop and 390px on all distinct shared layouts. Run the relevant existing tests. Record source complete separately from runtime applied and owner accepted; no server restart/deploy/main publication.

## Follow-on appearance and placeholders
Audit current map and UI for real remaining placeholders, dead buttons, false availability claims, missing empty/loading/error states and broken narrow-screen layout. Make a bounded defect list with evidence and acceptance, implement one unclaimed slice at a time. Do not generate fake backend success or invent data to conceal an unimplemented feature. Routine product/architecture questions go to C; defer owner-only questions and continue another item.