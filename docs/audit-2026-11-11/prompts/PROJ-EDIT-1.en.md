# PROJ-EDIT-1 — the owner edits any project from the board: name, folder, icon

Priority: P0 (owner task, confirmed by the owner to the architect on 2026-11-18) · Area: project page and project registry · Global rules: `00-README.en.md`, `..\lanes\LANES-RUN.en.md`

## The owner's task (BOARD, verbatim)

> 2026-11-18T15:00+08:00 OWNER TASK PROJ-EDIT-1 (P0, owner Alex via chief architect; for the Vabes architect to queue to a free Cursor chat, same project-page area as PPL-NAV and PROJ-PROVIDER-1). GOAL: the owner edits ANY project from the board himself: display name, project folder, icon. FACT: `project-update` exists, but `editable: user.has(key)` in app/project-registry.mjs makes every project from app/lanes.json (Luna, WebMoon, Red Hub, Katusha Help, Vabes) read-only, so the owner had to ask the architect to rename PULSATORIA by hand-editing lanes.json. SCOPE: (1) legacy projects become editable through a user overlay in the registry file (name, folder, icon) keyed by the stable project key; lanes.json is not rewritten and the key never changes; (2) "Edit" button on the project page and in the projects list opens the same form as Add project, prefilled; (3) folder change validates that the path exists and warns (does not auto-rewrite) when cycle dirs or launchers still point to the old folder, listing them; (4) the new name shows everywhere the project name is rendered (board, plan page, chats, Telegram report). OUT OF SCOPE: renaming the key, moving files on disk, changing cycles. ACCEPT: owner renames "Катюша Help" to any name and back from the UI without a restart; name survives restart; tests + typecheck green; a guard test that a legacy project is editable and its key is unchanged after rename. First step PLAN_ONLY (files touched), then IMPLEMENT behind the usual review.

## How it runs in the loops

1. **Plan — Lane-C, no code** (queue row "PROJ-EDIT-1 plan"): `..\evidence\PROJ-EDIT-1-plan.en.md` — every file to touch with `file:line`; where the overlay is stored and how it is read (the registry file is `%LOCALAPPDATA%\Vabes\projects.json`, see `createProjectRegistry` in `app/monitor.mjs`); every place that renders a project name (board, plan page, chats, Telegram report) with `file:line`; the order of commits and the test of each; what can break for projects that come from `app/lanes.json`.
2. **Implementation — Lane-K**, by that plan. Branch `cursor/PROJ-EDIT-1`, **stack** on `cursor/PPL-NAV-1-r2` at `ffbc3e85d6b050b999e7491585de00624febcd49`: the project page block is regenerated there and that head holds the GO. The generated block through `tools/build-project-plan-launch.mjs`, parity test green; no one-off patch script.
3. **Review — Lane-S or Lane-C**, with the table of ruling 18.

## Notes of the architect

- `app/lanes.json` is never written; the key of a project never changes; the overlay holds only name, folder and icon.
- Every value is validated on the server: the name by length and characters, the folder as an absolute existing path, the icon from the existing set. The route keeps the token and owner checks of `project-update`.
- "typecheck green" in the task: this repository has no typecheck step. Say so in the READY line; do not add one.
- Tests write only into temporary folders; no test touches the owner's real registry file.
- Owner-present acceptance after apply: rename «Катюша Help» to another name and back from the interface without a restart; the name survives a restart.
