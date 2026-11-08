# OWL-NAMES-REGISTRY-SYNC review

- Reviewed at: 2026-11-03 01:47:31 +07:00 (2026-11-02 18:47:31 UTC)
- Candidate: `cursor/OWL-NAMES-REGISTRY-SYNC`
- Verified branch HEAD: `403a407b1e41ac0dee153e6dcd5fd224f7da99dd` (matches the awaiting-review queue candidate)
- Scope: static source/spec review only; no tests, runtime, deployment, or status mutation.

## Verdict

NO-GO for current name-registry acceptance. The candidate changes every registry `nameRu` to Cyrillic while retaining Latin `nameEn`, and rebuilds exported registry metadata. The current review-queue instruction for this candidate says the owner canon requires Latin display names in every locale. The source UI selects `nameRu` when the Russian locale is active (for example `app/mascot/theme-settings.js`), so this candidate makes customer-visible names Cyrillic in Russian instead of keeping the approved Latin display names.

The approved family document lists bilingual pairs (Vabes/Вабес, Ada/Ада, Bytey/Байти, Evi/Эви, Sofa/Софа); the current queue's explicit display policy resolves the storage/display ambiguity for this review. Keep any Cyrillic aliases as separate localized pronunciation/description metadata; do not use them as the display-name field under the current policy.

## Bounded next task for K

After checking the active claim and current owner canon, keep `nameRu` aligned with the approved Latin display name for each hero (or introduce a separate Russian alias field only if an existing consumer needs it); rebuild the registry exports from the canonical source and add a focused assertion that rendered names remain Latin under both locales. Preserve stable IDs, job/voice/appearance IDs, and custom names. Submit a newer READY SHA. Runtime/public status remains unverified; no deployment or restart.

## Evidence

- `.dispatch/review-queue.json`: awaiting-review entry and current queue policy for this task.
- `plans/vabes-family-names-for-cursor.en.md`: approved bilingual name pairs and identity-preservation constraints.
- `brand/agents/team-registry-v01.json` at the reviewed candidate SHA: Cyrillic `nameRu` values.
- `app/mascot/theme-settings.js` at the reviewed candidate SHA: locale-based selection of `nameRu` for Russian display.