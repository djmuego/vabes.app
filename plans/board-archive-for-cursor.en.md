# BOARD-ARCHIVE-1 — Safe board history compaction

Status: specification ready; no implementation or live-board operation has occurred.
Owner source: D:\project\vabes.app\BOARD.md:4241, task dated 2026-11-10.
Prepared: 2026-11-10, local time Asia/Bangkok (+07:00).

## Decision

Create one Vabes-owned board archive tool that uses only project roots returned by the existing Vabes project registry. It must preserve history and unresolved work, default to a report-only dry run, and skip a board whenever its write safety cannot be proven.

The first implementation unit is BA-1: a pure planner and a default-dry-run CLI, covered by isolated fixtures. BA-1 must not create archive folders, locks, backups, or edit any real BOARD.md. BA-2 implements the file transaction against fixtures only. BA-3 adds the Logs-section action and a 04:00 local schedule, with live execution disabled until the owner has reviewed the preview and explicitly decided the first live run.

## Current source evidence

- The owner task is present in BOARD.md at line 4241 and asks for a 150 KB size threshold, a 24-hour cutoff, preservation of open claims/ready/owner asks and current work, deduplication of repeated boilerplate and hourly AUDIT PASS runs, a dry-run report, a backup, a lock, a Logs-section button, and a 04:00 local schedule.
- app/project-registry.mjs:52-56 validates the stored projects and their absolute folders; lines 65-84 merge those with legacy projects from app/lanes.json. app/monitor.mjs:51,62 loads that legacy config and instantiates the project registry, including the VABES_PROJECTS_FILE override for the registry path.
- app/monitor.mjs:1155 has an existing local-time daily report timer. It is not a board archive scheduler and does not authorize enabling this task.
- No tools/board-archive.mjs or board-archive library/test exists in the current source tree. The runtime task index had no BOARD-ARCHIVE-1 entry before this handoff.
- Current runtime status: not implemented; no server, lane, provider, or schedule was changed; no board was archived or rewritten. The root BOARD.md received only this append-only planning record.

## Exact ownership and files

BA-1 (next bounded implementation unit, after the current W89/G07 P0 stream and exact claim checks):
- New app/lib/board-archive.mjs: pure line parser and planning functions. Inputs include board text, observed time, threshold and cutoff. No filesystem or process APIs in this module.
- New app/lib/board-archive.test.mjs: offline fixtures only.
- New tools/board-archive.mjs: read-only registry discovery and dry-run report. Dry run is the default; no write/apply mode is included in BA-1.
- Reuse the existing project registry and VABES_PROJECTS_FILE resolution. Do not scan arbitrary disks or infer project roots from logs. A project is eligible only when the validated registered folder has a direct BOARD.md file.

BA-2 (separate READY/review):
- Add the apply transaction and fixture-only I/O tests. Do not execute it against a live board.
- Acquire an exclusive per-board archive lock. Skip on any unresolved iteration/claim, malformed state, inaccessible board, unsupported encoding, changed source digest, or uncertain classification. Re-read and compare the board digest immediately before replace; abort if another writer changed it. Never break or delete a stale lock automatically.
- Write archive and backup before replacing the active board. Replace through a same-directory temporary file and atomic rename. Keep a BOARD.md.bak for at least 24 hours. Preserve the original CRLF or LF sequence. Keep archived logs indefinitely; do not purge archive data.
- Reuse a verified iteration-busy signal if the project runner exposes one. An unresolved BOARD CLAIM is independently sufficient to skip. If no reliable signal can establish that every lane is idle, BA-2 must remain fixture-only and the live write gate stays closed.

BA-3 (separate READY/review; preview is available before the owner first-run decision):
- Add one Preview archive action in the existing Logs section (M4). It displays the project, source size, threshold, exact records and destination archive file proposed, plus protected-record and skip counts.
- Add a 04:00 local scheduler with a persisted once-per-local-day marker to prevent duplicate runs. The scheduler and apply action remain disabled by default until the owner has reviewed the dry-run report and explicitly decided the first live run. No preview is to be reported as an archive having been applied.
- Reuse the existing authenticated local action route, Origin checks, project registry and UI module/embed path. Do not add an inner script tag to app/index.html or a new permission.

## Archive selection contract

1. Trigger only when a registered project BOARD.md is larger than 150 KiB (153,600 bytes). If it is at or below the threshold, make no plan to compact it.
2. The cutoff is the observed run time minus 24 elapsed hours. Select only complete, timestamped log records older than the cutoff. Group multiline continuations with their owning record. Never guess the timestamp of an unparseable line.
3. Keep unresolved CLAIM records until a matching DONE or RELEASED is present for the same lane and stable task ID. Keep every READY FOR REVIEW record until a matching REVIEW for the same task and full commit SHA is present.
4. Keep unanswered ASK ARCHITECT / ASK OWNER records until the same stable request ID has an answer. Keep ACTIVE/QUEUED task specifications and all OWNER GO / OWNER TASK records from the last seven elapsed days.
5. Keep the document title, permanent rules/instructions, current lane guidance, and the heading needed by each protected record. A dated heading may move with its historical record group only when the entire group is eligible.
6. Any line with an unknown format, missing ID, conflicting state, bad date, or ambiguous match is protected. A protected item must never be removed merely to get under the size target.
7. In a fixture, a board larger than 150 KiB should fall below 100 KiB after eligible history is planned, with protected records unchanged. If exclusions prevent that target, report the residual size and do not widen the archive selection.
8. Archive destination is archive/BOARD-YYYY-MM-DD.md next to the board, using the local date of the run. Preserve relative line order in both the active board and archive. Re-running an identical plan must not duplicate archived records.

## Deduplication

- Collapse only adjacent byte-identical ASK ARCHITECT / OWNER-TIMEOUT boilerplate into one displayed line with an explicit repetition count. Retain the stable task/request ID, every distinct completion marker, and unresolved status; do not turn unanswered asks into answered asks.
- Collapse AUDIT PASS runs only when they belong to the same lane and local hour. Emit a summary with count and first/last observed timestamps. Preserve individual lines in the dated archive before they leave the active board.
- Do not deduplicate CLAIM, READY, REVIEW, OWNER GO, OWNER TASK, STOP/HOLD, quota, incident, or decision records.

## Acceptance scenarios for implementation

1. A board below or equal to 150 KiB produces an empty plan.
2. A 160 KiB fixture containing old resolved logs and current/open records produces an archive plan that is below 100 KiB when the protected lines permit it; open claims, unreviewed READY, unanswered asks, recent owner records and rules are byte-identical in the active output.
3. An unanswered ASK remains protected even when repeated; the active summary displays the count and the archive receives no unresolved ask.
4. Same-lane AUDIT PASS records in one hour become one summary; different lanes or hours do not combine.
5. Malformed dates, unknown line types, or ambiguous task/commit matches are retained with an explicit protected reason.
6. CRLF and LF fixtures preserve their original line ending style. A second identical plan creates no duplicate archive records.
7. Apply fixtures prove that a changed source digest, unresolved claim, active iteration marker, lock contention, backup failure, archive write failure, or atomic replace failure leaves the active board untouched.
8. Dry-run tests prove that no directory, lock, backup, temporary file, or BOARD.md mutation is created.

## Stop conditions and first-run gate

- Skip missing/unreadable BOARD.md files, invalid project roots, paths that resolve outside the registered folder, reparse-point/symlink targets, malformed boards, any unresolved claim, any active iteration marker, lock contention, or changed digest.
- On any ambiguous classification, preserve the record and report why. Do not delete, trim, rewrite, or repair malformed history.
- The first live archive run is owner-decided. After BA-1/BA-2/BA-3 are reviewed, produce a dry-run report that lists every project, byte count before/after, proposed archive file, moved record count, protected record count and skip reason. Move nothing. Wait for the owner to decide the first live run; do not infer approval from implementation or from an earlier GO.
- No main/deploy, server restart, real provider call, secret read, new access, or edits to other project source. Any multi-project board write is prohibited until the first-run gate is explicitly satisfied.

## Rollback and truthful status

- Rollback for an approved apply is restore from the adjacent BOARD.md.bak, after verifying the expected source and archive digests. Never overwrite a newer board or delete its appended lines during rollback.
- Until separately reviewed and activated, report: spec ready; source not implemented; dry-run not run; boards unchanged; schedule disabled; runtime unchanged.