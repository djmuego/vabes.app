# W107-HOME-CYBER review

- Reviewed: 2026-11-02T04:00:03+07:00 (UTC 2026-11-01T21:00:03Z)
- Verified branch HEAD: `fc4e287b4831c6918f0fb46e85ee0c01ead42541` (`cursor/W107-HOME-CYBER`); K claim is released in BOARD.
- Verdict: NO-GO for current Home integration at this SHA.

## Reproducible conflict

`app/mascot/cyber-home.js` injects `.vfh-root[data-cyber=true] .vfh-perch-row{display:none!important}` and centers a single cyber stage. The current owner requirement (W94-HOME-LIFE, also present in the canonical task manifest) requires all four installed appearances visible on separate Home perches, with one chat/mic/audio/request owner. The candidate therefore hides required customer-visible content when its cyber preference is active. This is a source-level conflict; no browser/runtime behavior was exercised.

The candidate READY reports 406/406 checks, but checks were not rerun. This review does not accept runtime, browser, responsive, audio or deployment behavior. The earlier four-perch source integration review is at `.dispatch/review-queue.json` entry `W94-HOME-LIFE-ROOT-INTEG` (commit `c77345b56ff704001621a2dfb2a76486dc4d59d8`).

## Next bounded task for K

Revise the Home cyber skin to coexist with the four-perch layout: preserve all four visible appearances at each Home render; apply cyber presentation without hiding `.vfh-perch-row`; retain one active chat/mic/audio/request owner and keep decorative companions inert, muted and `aria-hidden`. Add focused source acceptance for four rendered perches under the cyber preference and submit a newer READY SHA. Keep preview delivery and runtime/browser acceptance separate.

No source edits, tests, runtime actions or deployment were performed by C.
