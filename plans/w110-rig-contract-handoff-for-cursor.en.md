# W110 rig contract handoff — heroes 02–08

Status: READY FOR BUILD handoff. Documentation/design scope only; no art, runtime, source, deploy, or provider work is performed by this document.

## Canonical inputs and identity

- Canonical roster: `brand/agents/team-registry-v01.json` (`vabes-eight-heroes-v1`). Preserve the exact IDs and order: `02-bid`, `03-ada`, `04-ori`, `05-evi`, `06-sofa`, `07-pip`, `08-patch`.
- Hero names, jobs, voice assignments, stable IDs, existing model-job references, and custom names remain sourced from the current registry and approved family-name instructions. Do not infer display identity from the old five-character list in `plans/owl-team-scenario-bible.en.md` §1/§4. In particular, do not rename `02-bid` or `04-ori` from stale prose.
- `01-vabes` is the preserved reference implementation. Do not overwrite its established reference, asset or rig source in this slice.
- Rig contract source: `plans/owl-team-scenario-bible.en.md` §5, reconciled with `plans/design/owl-bible/outline-and-rig-dictionary.md`. The registry's current `requiredParts` names are compatibility identifiers; additions must be additive and mapped explicitly, never silently renamed.

## Bounded deliverable

For each of the seven IDs, create or update only its directory under `brand/agents/chibi-team-v01/<id>/` with the §5 reference package: `master.png`, `turnaround.png`, extra expression/hand/mouth sheets, cut-out runtime parts, and `rig.json`. Before authoring, inventory that exact directory and record each artifact as present, missing, or stale; preserve existing approved work and replace nothing solely because it predates this task.

Each `rig.json` must use one identical top-level schema and declare per-hero `scale` (main heroes `1.0`; reserve heroes `0.6`), part names, pivots and sockets. Include the §5 parts and sockets exactly, with explicit mapping from the already registered part keys. Add the separately articulated lower beak, open/fist hands on both sides, and tail as additive parts. Existing `head-yaw`, `head-lift`, `torso`, eyes, lids, wings, feet, beak, jaw, mouth and identity keys remain available. Keep anatomical L/R convention and pivots consistent with the shared rig dictionary.

## Review evidence and acceptance

- Inventory table lists all seven IDs × required artifact groups and their before/after states.
- Every master is front-facing A-pose on plain background with even light; each turnaround has front, side, back and 3/4 views on one aligned ground line.
- Expression sheet includes beak open/closed and eyes closed/half/happy; hand sheet includes open/fist for both sides; mouth sheet includes two talking shapes.
- Each cut-out part has transparent background, documented pivot, stable name, and corresponding socket where required. No part is renamed without a compatibility mapping.
- A schema/asset validator reports per-ID missing files, duplicate part keys, missing pivots/sockets, dimension/alpha issues, and inconsistent top-level rig keys. Include its exact command and result; do not claim runtime integration from static asset validation.
- Compare each hero against the `01-vabes` proportion reference and the shared dictionary. Reserve scale is metadata consumed later; do not resize artwork to 0.6 and then also scale it at runtime.
- Submit an updated asset manifest / READY evidence and stop. Runtime wiring, multi-owl stage, storyboards, audio and 3D jobs are separate tasks; no paid generation or bulk generation allowance is inferred.

## Ownership and stop conditions

Cursor K owns implementation only after checking active claims for the seven target directories and any shared registry/manifest. If any target is actively owned, exclude that target and report the exact owner/path; do not overwrite or wait on a shared writer. No changes to `app/**`, `site/**`, generated runtime bundles, registry identity, voices, model-job IDs, permissions, running processes or deploy targets. If the existing generation manifest disallows the requested image production or allowance is unclear, stop asset generation and return the exact blocker for owner routing; do not substitute a paid provider.

## Next bounded task for K

Check the current claim ledger for the seven exact asset directories. Then inventory them and implement the seven-ID §5 asset/rig contract in conflict-free directories, starting with missing registered rig metadata (`03-ada`, `05-evi`) while preserving existing work for the other IDs. Submit one READY candidate with the inventory, validator output and exact SHA. Do not mix W108 audio or runtime integration into this slice.
