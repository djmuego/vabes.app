# BOARD-LIVENESS-IDENTITY (P1) - a lane is alive when its process is alive, not when the last log line says so

Owner of the spec: chief architect. Implementer: K. Reviewer: C. Written 2026-11-02 23:3x +07.

## Why
`laneStatus()` infers liveness from the trailing line of the shared `loop.log`. The runner prints `another loop is already running ... exiting` when a duplicate launch is refused; that line becomes the last line and a healthy lane (Red Hub Cursor, lane 11 on 2026-11-02 22:22) is shown as stopped. The same wrong state feeds the guard, the attention incidents and the owl.

## Rules
L1. Liveness = `loop.pid` content + process command line check (the lane's own runner path), never the last log line.
L2. Lines `another loop is already running`, `stale loop.pid ... taking over` and `skipped duplicate` are ignored for state; a refused duplicate is a WARN counter, not a state change.
L3. State vocabulary stays as today (working, idle, pause, cap, stopped, hold, stuck, down). A lane with a live process and a fresh heartbeat is never `stopped`.
L4. Add `liveness.reason` (pid-alive, pid-stale, no-pid, duplicate-refused) to the lane status for diagnostics and the SLA ladder.

## Acceptance
Fixtures from the real incident (lane 11 loop.log tail with the duplicate-launch line) -> state stays `working`/`idle` with a live pid; stale pid -> `down`; duplicate refused -> WARN only. Pure function `classifyLiveness({pidFile, procs, logTail, now})` with tests; wiring into `laneStatus` is a second slice. Restart only through the gate.
