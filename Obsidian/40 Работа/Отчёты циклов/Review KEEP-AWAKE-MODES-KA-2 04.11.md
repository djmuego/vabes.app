VERDICT: GO-SEC cursor/KEEP-AWAKE-MODES 4bf3d3c507c949131b41c0b28b6bf4bb49248b2d

# Review KEEP-AWAKE-MODES KA-2 (lane S, 2026-11-04)

- Diff vs loops-main: 7 files, +491 (helper ps1, settings store, monitor wiring, tests). `npm test` 114/114; focused keep-awake 17/17.
- Mutation: removed `stopHelper()` in the `!hold` branch of `sync` -> 1 test failed; reverted.
- SEC checklist: no secret read/printed; no network; helper path pinned next to monitor (`keepAwakeHelperScriptPath(here)`), not user-supplied; argv built from enum mode + numeric pid (no shell, no injection); kill only the tracked child pid of our own spawn (never by name); settings file written 0600 via temp+rename; `awake` action only accepts enum mode (unknown -> off); helper self-exits when the monitor pid disappears; CLAUDE.md hard floor untouched (keep-awake never starts/stops cycles).
- Non-blocking nits:
  1. `startHelper` registers only `exit`, no `child.on('error')`: a failed spawn of powershell.exe would raise an unhandled 'error' event and could crash the monitor. Add a no-op/log handler.
  2. If the helper dies immediately, every `status()` poll respawns it (no backoff).
  3. Parent-liveness by `Get-Process -Id` is pid-reuse-prone (60 s poll); acceptable.
  4. `invalid-mode` message exists but is unreachable (parseAwakeMode never throws).
  5. Runtime unverified; monitor restart not performed (not S's job).
POST-REVIEW OPUS.
