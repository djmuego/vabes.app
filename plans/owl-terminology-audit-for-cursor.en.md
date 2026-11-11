# OWL-TERMINOLOGY-AUDIT — read-only identifier inventory

Status: specification ready; task remains P3 and queued after the first-sales gate. Implementer: K. Reviewer: C.

## Goal

Produce a Russian, source-backed inventory of technical `owl` / `сова` identifiers outside the frozen Home files. This is an inventory and disposition decision only. It must not rename code, paths, assets, data, APIs, selectors, storage keys, or user-facing identities.

## Evidence and constraints

- `.dispatch/runtime-task-index.json` registers `OWL-TERMINOLOGY-AUDIT` (`OWNER-OWL-TERM-20261103`) as P3, `queued-after-first-sales`, with no specification path. Its existing next-step text asks for a read-only grep outside frozen Home files, a table in Obsidian/30 Interface, no renames, and low priority under the one-stream rule.
- `CLAUDE.md` identifies `owl` file names, the `vabes-owl` element, and some labels as legacy technical vocabulary; it says not to rename these piecemeal or introduce new owl-specific names outside the established Home/mascot areas.
- `brand/agents/team-registry-v01.json` is the current nine-character registry. Preserve all stable IDs, display names, specialties, custom names, voices, and asset references; do not infer a migration from older five-character lists.
- `app/owl-chat.js` currently documents a W175 shim and calls `/api/owl`. Treat this as a potentially consumed route until its producers and consumers are traced; do not change it in this task.

## Bounded scope

1. Do not start this task before the manifest's first-sales gate and higher-priority work order clear it. Do not take or interrupt an active source claim.
2. Search tracked text source and configuration files for case-insensitive `owl`, `vabes-owl`, `vabes.owl`, `owl-`, and Russian `сова` tokens. Exclude `.git`, `.worktrees`, `node_modules`, vendor copies, build outputs, and frozen `app/home-*` / `app/mascot/**` work. Do not read secrets or print credential values.
3. Include only occurrences that function as technical identifiers or contracts. Put ordinary prose and user-facing copy in a separate short “not an identifier” count; do not propose copy edits here.
4. For generated artifacts such as `app/index.html`, do not duplicate every embedded occurrence as an independent source row. If a generated identifier matters, map it to its generator/source and record a parity gap only when evidence supports one.
5. Write the inventory to `Obsidian/30 Интерфейс/Аудит технических идентификаторов owl.md` in Russian. This output path was selected for this missing spec and must be checked for an existing file immediately before creation; preserve any file found there.

## Required report table

For every distinct source occurrence or contract family, record:

| Source and line | Identifier/token | Kind | Verified producer/consumer | Rename risk | Disposition |
|---|---|---|---|---|---|

Use these `Kind` values where applicable: file/module path, custom element/API route, DOM/CSS/data hook, event/message type, local-storage key, audio/asset key, user-facing copy, other. Use only evidence from the current source tree; mark an unknown consumer explicitly instead of guessing.

Disposition must be one of:

- `KEEP`: stable compatibility/data contract or its consumer has not been proven removable.
- `DOCUMENT`: legacy technical name stays; record its role and owner.
- `REVIEW LATER`: evidence supports a coordinated future migration, but no migration is authorized by this task.
- `OUT OF SCOPE`: frozen Home/mascot surface, generated duplicate, or plain copy; record the exclusion reason.

The report must summarize searched paths, excluded paths, file and hit counts by token class, unresolved ownership/consumer questions, and the next exact evidence needed before any future rename. Do not change this audit into a proposal to rename all identifiers.

## Acceptance scenarios

- A second read-only search using the recorded token set and path exclusions can reproduce the report's file and hit counts.
- Every included hit has a source path/line and a verified consumer or an explicit “unknown” label.
- Stable contracts (`/api/owl`, storage keys, custom-element tags, event IDs, asset IDs, selectors, and file paths when present) are classified separately from prose; no source edit is required to complete the report.
- Frozen Home/mascot files and generated copies are excluded or represented only by a source mapping, not silently omitted.
- The report ends with: audit complete; no code or runtime change; terminology migration remains a separate future decision.

## Ownership, safety, and completion

Owned output: the new Russian Obsidian report only. Do not edit `app/**`, `widget/**`, `tools/**`, `brand/**`, generators, tests, runtime configuration, or the registry. No provider calls, process actions, server restart, integration, release, or deploy. No tests are needed for this read-only inventory.

If the first-sales gate is not recorded, a frozen path is ambiguous, an active owner would need to be displaced, or a consumer cannot be established safely, stop and record the exact blocker in the report/BOARD. Do not ask the owner to restate existing requirements. Completion of this audit does not mark the naming migration, runtime, or product delivery complete.

## Rollback

No source/runtime rollback is required. The report is a new documentation artifact; if it must be corrected, append a dated correction rather than rewriting source history. If the report path exists when the task starts, stop and reconcile with that file before writing.
