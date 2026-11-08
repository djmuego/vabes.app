# W89-LIVE-LIFECYCLE review ? cb13f11

Reviewed: 2026-11-02T18:00:41Z
Candidate: `cursor/W89-LIVE-LIFECYCLE-r3` at `cb13f11e65e66aa91d551de7ed1d977d7ab0ac1d` (current checkout HEAD; claim released in BOARD).

## Verdict

NO-GO for this candidate. The lifecycle changes add error release and hidden/pagehide teardown, but the same commit removes 9,350 lines from `app/index.html` (`git diff-tree --numstat`: 131 insertions, 9,350 deletions; 14,366 lines in parent versus 5,576 at HEAD). The deletion begins inside the embedded `VabesCyberStatusFeed` implementation and removes most of its event, reset, tick, layout, and subsequent embedded runtime content. This is a broad generated-bundle regression unrelated to the bounded W89 lifecycle acceptance and makes this candidate unsafe to accept.

## Bounded next task for K

Rebuild `app/index.html` from the exact currently released sources using the canonical embed/sync procedure; inspect generated diff and retain all current root shell changes. Add/retain a parity check that fails if the bundle omits the complete embedded `VabesCyberStatusFeed` body. Re-submit a newer READY SHA. Keep the lifecycle fix scoped and verify it is still present in source and generated output. No runtime restart or deployment is part of this review.

Runtime/browser behavior remains unverified. No tests were run for this review.
