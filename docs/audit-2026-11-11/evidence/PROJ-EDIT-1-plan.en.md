# PROJ-EDIT-1 — implementation plan (step 1)

## Baseline and invariants

Implementation is on `cursor/PROJ-EDIT-1`, stacked on the reviewed `cursor/PPL-NAV-1-r2` head `ffbc3e85d6b050b999e7491585de00624febcd49` as required by the queue.

- Persist legacy-project overrides in `%LOCALAPPDATA%\Vabes\projects.json`, keyed by the existing stable project key. On the first edit, create a minimal overlay containing only `key`, `name`, `folder`, and `icon`; preserve the key and all metadata inherited from `app/lanes.json` (status paths, claims, map docs, and cycle records).
- Keep `app/lanes.json` read-only. Do not rename keys, move files, or rewrite cycle folders or launchers.
- Validate the name, absolute existing project folder, and icon on the server. The icon allowlist must match the existing set in `app/project-icons.js:4-23`, rather than accepting arbitrary regex-shaped values.
- If the folder changes, show the affected cycle names, directories, and launchers that still point into the old project folder. Save the project folder while leaving those paths untouched. Do not silently block a valid folder change because those records remain.
- Reuse the existing project wizard's edit mode. The server keeps the current token and owner checks on `project-update`; no owner-only setting is relaxed.

## Files to change and checks

| File | Current anchors | Planned change / acceptance check |
|---|---|---|
| `app/project-registry.mjs` | `merged()` and status projection at 67-104; `update()` at 148-161 | Allow a legacy key to acquire a minimal overlay on first update; merge its name, folder, and icon while preserving inherited metadata; expose edit capability for both legacy and already-overlaid projects; validate icon IDs against the existing set; return a folder-change warning listing affected cycle folders and launchers without changing them. |
| `app/project-registry.test.mjs` | fixture at 8-14; legacy merge coverage at 75-97; user icon/update coverage at 99-122 | Add temp-file tests for rename and icon on a legacy project, unchanged key and `lanes.json` fixture, exact overlay fields, persistence after constructing a new registry instance, invalid path/name/icon with no write, and a folder change that lists legacy and user-cycle paths without rewriting either. Keep all test writes in the existing temp fixture. |
| `app/lib/project-plan-launch.mjs` | card actions at 1938-1944; list at 2038-2057 and card at 2064-2088; workspace bar/header at 2988-3035 | Render localized Edit actions on each project card and the project page, carrying the stable key. Pass the edit capability into both render paths. The action opens the same wizard as Add project. |
| `app/lib/project-plan-launch.test.mjs` | list test at 40-54 | Assert list and project-page Edit controls are present, localized, and carry the selected project key; preserve existing card navigation and cycle controls. |
| `app/index.html` | registry metadata/list assembly at 25854-25878; page/list rendering at 25950-25980; project click delegation at 27229-27236; wizard and edit workflow at 28094-28129 and 28138 | Pass registry edit metadata to the list and workspace renderers; delegate the new Edit action to `openProjectWizard('edit', key)` before the card-select handler. Reuse current prefill and `project-update` save path, removing only the legacy-read-only UI guard. Show the folder warning with affected paths. Make shell changes by exact replacement; regenerate the embedded `VABES_PROJECT_PLAN_LAUNCH` block from its source module. |
| `app/lib/project-plan-launch-embed-parity.test.mjs` | parity test at 29-37 | Run after the generator; it must prove the generated block matches byte-for-byte and parses. No generator source change is expected. |

`tools/build-project-plan-launch.mjs:18-51,138-150` is the authorized generator for the source module above; run it on the implementation branch after changing the module. Do not leave a one-off patch script on the branch.

## Name propagation to existing views

`projectMutation()` applies the registry to the in-memory config after a successful update (`app/monitor.mjs:770,818-826`), and startup applies it at `app/monitor.mjs:84,90`. The existing data path should therefore make the new name visible without restarting:

- Board/project list: `app/monitor.mjs:544,570-573` and `app/index.html:26010-26017`.
- Plan page: `app/index.html:25960-25980`; the page renderer uses the supplied name at `app/lib/project-plan-launch.mjs:528-532`.
- Chats: the chat page gets the name from the project list at `app/index.html:24960-24974`; `app/lib/chats-hub.mjs:587,631,645,660-666` renders it. The multi-project terminal gets names from the configured project roster at `app/chats-terminal.mjs:274-278` and displays them at `app/chats-terminal-ui.js:181,213-219`.
- Telegram reports: `tgProjects()` maps the current configured names at `app/monitor.mjs:1051-1056`, then feeds compact and PDF reports at `app/monitor.mjs:1226-1228,1730-1731`; renderers use `project.name` at `app/lib/report-compact.mjs:16,24-26` and `app/pdf-report.mjs:139-146,194`.

No source changes are expected in those propagation modules. Add regression assertions using the renamed project name in the existing chat and report tests: `app/lib/chats-hub.test.mjs`, `app/lib/report-compact.test.mjs`, and `app/pdf-report.test.mjs`. New reports use the current name; archived reports remain historical snapshots.

## Commit and validation order

1. Implement the registry overlay, validation, and folder-warning contract; add registry tests.
2. Add card/page Edit actions and connect them to the existing prefilled wizard; add rendering and click-path coverage. Preserve the stable key and existing owner/token checks.
3. Regenerate the project-plan-launch block, run parity, and add the renamed-name checks for board/plan, chats, and newly generated Telegram reports. Do not edit `app/lanes.json`.
4. Run the focused tests: `project-registry.test.mjs`, `project-plan-launch.test.mjs`, `project-nav-page-call.test.mjs` (or a dedicated wizard-click harness if the existing harness cannot cover delegation), `project-plan-launch-embed-parity.test.mjs`, `chats-hub.test.mjs`, `app/lib/chats-terminal.test.mjs`, `report-compact.test.mjs`, and `pdf-report.test.mjs`.
5. Run the full app suite inside the machine slot on Node 24 and compare failing test names with the empty control list `.tmp/audit/probe-app-2200-fail.txt` (the base PPL-NAV-1-r2 READY also reports zero net-new failures). Report `0 net-new` against that control. The repository has no typecheck step; say so in READY. Owner-present acceptance after apply: rename “Катюша Help” and rename it back in the UI without restarting; confirm the name survives a restart.
