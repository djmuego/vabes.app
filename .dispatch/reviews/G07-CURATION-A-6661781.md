# G07-CURATION-A review

- Candidate: `cursor/G07-CURATION-A`
- Verified HEAD: `66617814d6b2d980d7b05fbf91b5b6f9381d1012`
- Claim: released (`DONE K G07-CURATION-A`, BOARD 2026-11-02 05:18:45 +07)
- Verdict: NO-GO for Slice A acceptance at this SHA.
- Scope: read-only source review; reported tests not rerun. No runtime, provider, or source mutations.

## Reproducible acceptance gaps

1. The READY claims a six-stage deterministic pipeline, but `buildReport` exposes only collect, dedup, normalize, score, and report (five stages); there is no redaction stage or call. The spec explicitly requires redaction, and fixtures for sensitive-value redaction are absent.
2. `scoreEpisode` assigns `correctness = 70` to every episode without any evidence. Thus the core quality score asserts correctness without support; a heuristic completeness/readability score may be useful, but must not label unsupported correctness.
3. `episodeFromRows` retains system-role content and the normalized output writes it to `accepted.jsonl`; no policy filtering/redaction protects sensitive prompts or credentials.
4. Apply writes directly into any configured `outputDir` using recursive mkdir and overwrites three named files. It does not enforce the spec's new-output-directory constraint, verify the source snapshot still matches before apply, or preserve an existing destination.
5. Report omits excluded/quarantined reason details and source-level capability/error summaries; current line parser quarantines an entire file on one malformed row. These are bounded transparency issues for acceptance.

The cited 8/8 focused and 105/105 suite results are READY-reported, not independently rerun. Their success does not cover the missing redaction/security/apply-boundary cases. No runtime/UI integration is claimed.

## Next bounded task for K

Create a newer READY SHA for Slice A only. Add a deterministic redaction stage before accepted output; exclude or explicitly handle system messages; never emit credential-like fixture values; replace the correctness constant with an evidence-backed component or mark correctness unknown and remove it from the total; make apply refuse existing/non-empty destinations and detect source-hash drift; expose per-source parse/quarantine reasons. Add focused fixtures for secrets, prompt-injection/HTML as inert text, malformed lines, destination collision, and stale source hashes. Keep inputs immutable, no imported code execution, no UI, provider calls, restart, or deploy. Rebuild/report exact commands and tests.
