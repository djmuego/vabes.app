# W110 rig contract — bounded Cursor handoff

Decision date: 2026-11-01. Source: `plans/owl-team-scenario-bible.en.md`, §5 and §7. This handoff queues the already-approved contract; it does not authorize new art generation services, paid calls, runtime changes, or replacement of existing assets.

## Shared acceptance contract

For each roster hero ID `02` through `08`, preserve the existing identity, proportions, stable ID, voice assignment, custom display name, and any existing 3D job output. Store only the approved deliverables under `brand/agents/chibi-team-v01/<id>/`. Match the `01-vabes` runtime proportions and the exact part/socket names in the source bible. Add lower beak, open/fist hands, and tail as shared rig parts; do not create motion-specific art variants.

Each hero package must contain:

- `master.png`: front A-pose, plain background, even light; one turnaround sheet with front/side/back/3-4 views.
- Expression sheet: beak open/closed; eyes closed/half/happy; mouth talking shapes 1/2.
- Hand sheet: left/right open and fist states.
- Runtime cut-outs: `head`, `body`, `armL`, `armR`, `handL`, `handR`, `legL`, `legR`, `tail`, `eyelids`, `beakLower`; head views front/side/back/3-4 and full-body side/back sprites.
- Sockets: `handL`, `handR`, `headTop`, `back`, `chest` with coordinates in the rig's normalized canvas units.
- `rig.json`: identical key set across all seven heroes, explicit per-hero scale; children use `0.6` scale. Include canvas size, pivots, socket coordinates, part filenames, and validation version.

## Build order and task boundaries

1. `W110-RIG-02-04`: produce and validate packages for roster IDs 02, 03, 04. Establish the schema and one compatibility fixture. No renderer wiring.
2. `W110-RIG-05-08`: produce and validate packages for IDs 05, 06, 07, 08 against the frozen schema from task 1. No renderer wiring.
3. `W110-RIG-VALIDATOR`: add a deterministic offline validator/manifest check for all seven packages: required files, image dimensions, identical JSON keys, finite normalized pivots/sockets, matching part names, and child scale 0.6. Report missing assets without fabricating placeholders.
4. `W110-RIG-REVIEW`: C reviews exact READY SHA and validator evidence. Runtime integration is a separate task after asset acceptance and single-writer claim check.

Before either production slice, resolve roster IDs 02–08 from `plans/characters/vabes-family-approved.json`; if any ID is absent or conflicts with existing outputs, stop that hero slice and report the exact conflict. Do not infer identities from names in historical story notes. Keep a per-hero claim scoped to that hero directory; no overlapping writers.

## Stop conditions and evidence

Stop only the affected hero package if roster identity, source rig contract, or output provenance conflicts. Preserve all existing files. No secret/account access, paid generation, provider calls, app/widget source edits, deploy, runtime restart, or audio work. READY evidence must include the seven resolved IDs, file inventory, validator command/output, and image-sheet dimensions. Mark asset package readiness separately from runtime use.
