# Owner night note 2 — 2026-11-01 ~11:40 (owner going to sleep)

## N2-1 (P0) Flight speech is still too long — wire OWL-1 into the flight path
Owner observed in the running app: while the owl flies she "sings/talks" continuously for 6–7 s.
Required: one utterance ≤3 s, then at most ONE repeat no earlier than 3 s later, then silence for that flight. Any flight/wing sound ≤1.2 s, played once, quiet. Root cause: OWL-1/W91 are pure policies, not wired at call sites. This is the first call site to wire in the W91 integration slice (flight start, flight end, landing). PASS: fake-clock test of a full flight emits ≤2 utterances, total speech ≤6 s, gap ≥3 s; no looped audio element during flight.

## N2-2 (P1) Landing: wings, not a drop
On landing on a perch/branch the owl must visibly flap: 3–4 stronger wing beats on approach (flare/braking), short hover, soft touchdown, wings fold. No straight "plop" landing. Respect reduced motion and quiet mode (silent). Applies to the current widget flight and to W94 handoffs.

## N2-3 (P1) Owl complains of low RAM on a 24 GB machine — verify the warning
Owner closed messengers etc. and the owl still says memory is low. Check the metric and threshold behind the warning: use available memory (not "free" physical memory, not commit), compare against a sane threshold (e.g. <10% available for >2 min), name the top 5 processes by working set in the warning, show it once per hour max, silent at night/quiet mode, never stop loops because of it. Add tests with fixture readings. If the warning is correct, say which processes use it.

## N2-4 (P1, architect proposal, owner to confirm) Autonomy cards
While weekend autonomy is active, architect decisions inside the canon should not appear as blocking owner GO/NO-GO cards; show them as «решено архитектором» with undo. Only MONEY/ACCESS/PROD/DATA deletion create owner cards.
