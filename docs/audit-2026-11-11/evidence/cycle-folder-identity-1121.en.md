# Cycle folder identity across Windows and macOS

The T-16 candidate folds case on every path. A synthetic case-sensitive macOS volume with distinct `Loop` and `loop` folders reproduces the issue: the old helper keeps one of three rows, including the real duplicate. The isolated replacement keeps both distinct cycles and maps only the trailing-slash duplicate to its original row.

The candidate preserves Windows drive and UNC matching for the current Windows registry, keeps POSIX names case-sensitive, and declines to deduplicate relative, device and parent-traversal paths. Both rows remain when folder identity is uncertain. The map is scoped to the selected project, with lane numbers as its only output. The test does not establish case sensitivity for every physical volume. Windows case-insensitive matching follows the currently verified registry convention. A volume with another convention needs its own identity proof.

The new and retained suites pass 17/17. Read-only replay against trusted local definitions returns Vabes canonical lanes 16, 17, 18 and 1003, with three legacy/registry aliases. Katusha Help still has four distinct lanes with no aliases. No live monitor, project registry or product file was modified.

## Next integration step

Use the platform-aware rule in the already planned server-side integration covered by `GROK-PROJECT-LANE-WIRING-1121`. Keep legacy-first order and verify unchanged alias links, the status count, and project-scoped controls with fake operations. The product file owners retain the final change. Run one native review only on the approved composed package.

## Observation

Fresh read at 12:35 Singapore time on 2026-11-21 returned build `a159b5963b7d`, 5.13 GiB RAM and one free heavy slot. No execution or new launch failure was confirmed. Vabes Cursor K remains idle, Codex and Sonnet stopped, and Sofa held. WebMoon SEO remains stopped. Previous browser acceptance still awaits the reviewer identified in `CYCLE-OBSERVATION-DELTA-1121`.

Codex project UI, browser, readiness, library, voice and files snapshots have the same completed results and dependencies. Sound retains the latest exact `HORIZONTAL-SOUND-FIXTURE-1121` BOARD evidence. Cursor and Fable have the same terminal/ACP acceptance dependencies. Hermes and Krokbot evidence did not change, and current external process status was not confirmed. Katusha Help source digest remains `a5b8f258f36a519d5b3a0dd54b16dd4cdd9a4e550f4d33576119fce42b375e31`, with 56.7% verified and 92.7% written. Neither pending acceptance receipt has appeared.
