# BOARD-LIVENESS-IDENTITY-WIRE review

- Candidate: `cursor/BOARD-LIVENESS-IDENTITY-WIRE` HEAD `d3609fcc46925239e96a44c144acf114482d1621`
- Verdict: SCOPED GO for source wiring at this exact SHA.
- Evidence: `laneStatus` supplies `defaultRunnerPathForLane(l)` and looks up the PID in `PROCS.loops`; the snapshot producer emits `{ pid, cmd }`. The adapter passes that command line into `classifyLiveness`, which requires the runner token when a path is given. New tests cover a reused foreign PID and missing command line failing closed. STOP/HOLD precedence remains handled by `deadStateWhenProcNotAlive`.
- Limits: static diff review only; READY-reported focused/full checks not rerun. Runtime, cache freshness under a live monitor, restart, and operational behavior remain unverified. No source or live process was changed.
- Next bounded task for K: keep restart gated; add a fake PROCS snapshot adapter regression for stale cache or missing PID entry if the integration contract requires it, then take the next unclaimed manifest slice. Do not infer live liveness from source-only acceptance.