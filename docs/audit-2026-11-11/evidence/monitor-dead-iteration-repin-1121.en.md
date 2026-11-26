# Dead-runner status correction on the installed monitor preimage

21 November 2026, 05:59 SGT. The working build `264af5bcbfee` reported 0 active iterations, 5 live processes waiting, 18 stopped lanes and 1 HOLD. Three stopped rows, WebMoon 8 and Vabes 17/1000, still had old open-iteration markers with no live process. Free memory was 1.7 GB and both machine slots were free.

The previous isolated correction used a monitor preimage that predates the installed module and managed Claude Code update. The same change was reapplied to the current source in `.tmp/monitor-dead-iteration-repin-1121/monitor.mjs`. It derives the exposed iteration flag and elapsed duration from runner liveness. The prior result remains visible. A genuine active or timed-out iteration remains visible for a live runner.

- Installed monitor preimage SHA-256 `1fac89d05a86cd5f3574edb613095d52886d1ba30380b2ff7e5f777f9fe2570e`.
- Isolated candidate SHA-256 `daa1f8d5e83ba817872c198019c0def07a6f59cd42b9fb7d696adec7fcbdf101`.
- Baseline 2/3 with the expected stale marker failure. Candidate syntax and focused status, scheduled silence and MCP board tests passed 15/15. No running service, installed files or cycle state changed.

Release handoff for the project UI owner: incorporate this single expression move into the next eligible monitor candidate and repeat the focused checks against the composed file. If the composition includes ACP, preserve the independently reviewed stop and conversation handlers. Independently verify the built status response before proposing installation. This replay has no browser or machine slot dependency.

The seven Codex tracks have current results or owners. Project UI has an activation design handoff. Browser review and sound have preview receipts with remaining native resource or device checks. Readiness has an offline mount and awaits release composition. Library awaits the complete Mac package. Voice waits on the composed ACP page. Project files await session and project-grant wiring. Cursor's recorded browser run remains gated by memory. Fable Chat 2 is waiting for the exact Chat 1 ACP candidate, while Chat 3 owns just the assignment preview admission. Hermes reports scoped access to agent Katusha and denial for WebMoon. Its filtered MCP overview and the monitor's local overview are different surfaces. The report's embedded observation timestamp is later than its local file write time, so freshness is based on the file and installed build match, with the timestamp discrepancy noted. Krokbot's loop report matches the current live runner states. Playback evidence remains separate.

The live plan API confirms **56.7 verified / 92.7 written**, with an evidence source. Restored slice/document metadata is a presentation correction. The source and percentages are unchanged. The agent Katusha board has offline search and catalog candidate receipts, with live acceptance still pending.
