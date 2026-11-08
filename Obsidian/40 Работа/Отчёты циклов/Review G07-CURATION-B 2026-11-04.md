VERDICT: GO cursor/G07-CURATION-B 4b45f2d58f89bca1801795bec2a755afcca06173

# Review G07-CURATION-B (slice B, pure metrics)

- Diff vs loops-main: +179 lines, 2 files (app/lib/work-progress-metrics.mjs + test). Pure, no I/O, no SEC surface.
- npm test: 105/105 green. Focused: 8/8.
- Mutation: `success / total` -> `success / (total+1)` => 2 focused tests fail; reverted.
- Correctness: pooled rate sums counts (3/13, not mean of rates); zero denominators return null+reason, never 0; missing repair history is `unknown_history`, not zero; only matured episodes count.
- Nits (non-blocking): datasetUsableShare does not guard keptDistinct > importedDistinct or non-finite kept; aggregateSuccessRateFromParts does not validate NaN/negative parts; the "mutation" test is self-referential (cannot fail by itself); claimed_done excluded from verifiedShare by design - document it.
- Note: WIRE 76a62fc/fef6982 reviewed separately by architect (scoped GO). Runtime unverified.
