# STATUS-UTF8-WAITING review

- Reviewed: 2026-11-05T02:12:14Z / 2026-11-05T09:12:14+07:00
- Candidate: cursor/STATUS-UTF8-WAITING at b8a9ab0e33eec91fe08b4e99b572c69c24dcb982
- Verdict: NO-GO
- Scope: read-only source review. The worktree HEAD matched the READY SHA, the worktree was clean, and git diff --check loops-main..HEAD was clean.
- Test evidence: READY reports 26/26 focused UTF-8 checks and npm 123/123; not rerun.
- Runtime/data status: no runtime check, no restart, and no --apply; .dispatch/status.json was not modified.

## Findings

1. The A5-UTF8 acceptance in plans/loop-engine-queue-a-for-cursor.en.md requires assertCleanJson at every status writer and an audit of PowerShell writers. app/lib/status-json-io.mjs adds a guarded writer, but the worktree has no production call site for it; references are limited to its tests and tools/repair-status-utf8.mjs. The only production source edit, launch/tidy-pult.ps1, writes the Pult marker, not .dispatch/status.json. Therefore new waiting values remain unguarded and the /api/status acceptance is not established.
2. applyRepairedStatusJson copies to the fixed statusPath.bak path without checking whether that backup already exists, so a future authorized --apply can replace an earlier backup. The repair helper must preserve an existing backup or stop before writing.

## Bounded K handoff

- Follow the current absolute manifest first: STATE-GUARD slice 1 only, using D:\project\vabes.app\plans\state-guard-for-cursor.en.md.
- After the manifest's higher-priority sequence, rework A5-UTF8 from the existing D:\project\vabes.app\plans\loop-engine-queue-a-for-cursor.en.md: identify the actual producer of .dispatch/status.json waiting text; add the guard and explicit UTF-8 without BOM at that writer (or document that no automated producer exists); add a call-site Cyrillic round-trip regression; audit/list any PowerShell writer of this file; make backup creation non-clobbering. Keep repair dry-run only; no data rewrite, --apply, runtime wiring, or restart in this slice.
