# W107-LIVE-HERO-ROOT-INTEG — review

- Reviewed: 2026-11-01T16:37:37+07:00 (UTC 2026-11-01T09:37:37Z)
- Candidate: `bbc80ed5967430ccfb2012ba1934da4c7dacd5f0`; verified as current checkout HEAD on `cursor/W107-LIVE-HERO-ROOT-INTEG`. The separate worktree path recorded earlier does not exist; reviewed the canonical root commit diff.
- Verdict: SCOPED GO for bounded source integration only.

## Evidence

- Commit adds an explicit GET/HEAD `/mascot/*` allowlist and a separate Cyber Vabes asset resolver. Encoded paths, backslashes, repeated separators, dot segments, unknown routes and unsupported methods are rejected; arbitrary project paths are not mapped.
- Existing `app/monitor.mjs` imports `serveMascotRequest` and calls it from the request path; `attachMascotThemes` is used for the served dashboard. The integration therefore has a production source call site, though no runtime request was made.
- Preview mounts the puppet with sound disabled, offers explicit local actions, and destroys it on `pagehide`. Main-companion preference is written only after the explicit button; the cross-port preview routes the selection back to the application origin.
- READY reports 327/327 checks; not independently rerun. No browser, runtime, Home rendering, deployment, or user-acceptance evidence was established.

## Next bounded task

K: continue the queued W91 full-suite triage by recording all seven failing tests at the candidate revision and comparing each against the designated baseline; report exact pass/fail deltas. Keep live audio/runtime checks out of scope.
