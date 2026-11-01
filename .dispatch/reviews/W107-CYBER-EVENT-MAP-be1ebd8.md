# W107-CYBER-EVENT-MAP review

- Candidate: `cursor/W107-CYBER-EVENT-MAP`
- Verified HEAD: `be1ebd850e3703bcf136fa722a3656e6067e64f0`
- Scope: pure BOARD/lane text-to-action mapper and focused tests only.
- Verdict: **NO-GO for event classification at this SHA.**

## Evidence

The mapper checks broad `CLAIM_RE` before distinguishing event types. A real release record such as `RELEASE CLAIM K W107-CYBER-EVENT-MAP ...` therefore resolves to `sigTask` with reason `claim`, falsely announcing a new task. `COMMIT_RE` is also checked before review outcomes, so a review line that includes a commit identifier can be swallowed as `sigCode` instead of `sigNoGo`/`sigGo`. The focused tests cover a bare claim and review verdict without an overlapping marker; they do not cover either collision.

The candidate adds no event-source or Home wiring. Runtime behavior and browser playback are unverified, and this verdict makes no runtime or deployment claim. The branch HEAD was confirmed with `git rev-parse cursor/W107-CYBER-EVENT-MAP^{commit}`. Existing READY reports 5/5 focused tests; not rerun during this read-only review.

## Next bounded task for K

Keep the pure mapper scope. Anchor event detection to the actual BOARD record prefix/type and order specific review outcomes before READY/commit fallback. Add fixtures for `RELEASE CLAIM`, `REVIEW ... NO-GO ... <commit SHA>`, and `REVIEW ... GO ... <commit SHA>`. Preserve quiet-mode short-circuit, and keep Home/runtime wiring as a separate claimed slice after this mapper receives a newer READY SHA.
