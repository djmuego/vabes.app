# SYSTEM-EVENT-VOICE-1110 integration handoff

The asset scope is released. `manifest.json` lists 30 candidate Russian recordings and the required evidence for each stable ID. `ru/` contains the delivery audio. `raw/` contains unmodified provider output and generation records. The three audition clips are byte-identical to their delivery entries. FFmpeg and an independent libsndfile decoder verified the deliverables and sources. Human audition and owner acceptance are pending. Shared runtime and settings were outside this release.

## Binding and playback

- Resolve the candidate from the manifest by its exact `id`. Bundle only reviewed `ru/` files and the catalog via the owning build path. Keep the provider out of event playback. Missing, expired or undecodable audio leaves the visible event in place.
- Enable a mapping only when a trusted producer proves the row's `requiredEvidence`. The producer should emit `{ projectId, eventId, runId, revision, kind, occurredAt, evidence }` with the identifiers relevant to that event. Reject ambiguous or historical updates. Use project, stable event/run identity, kind and applicable revision as the dedupe key.
- Keep every ID disabled until its producer is verified. `hub/source/src/live/citySignals.ts` derives completion from estimated readiness reaching 100% and projects broad activity labels. Those labels cannot prove a successful build, passed tests, completed deployment or acceptance. A newly unresolved owner decision is a possible first binding after its routing and stable identity are confirmed. Text dedupe in the existing event announcer cannot replace event identity.
- Submit each clip once through the existing shared audio arbiter or an exclusive bridge, with one narrator. Use separate saved event frequency and volume. Keep silence on mute and protect active owner conversations. Start from a fresh baseline on entry and reconnect. Follow the brief's queue limit of eight, TTLs of 10 seconds for routine entries and 45 seconds for actionable entries, and cleanup on page hide, cancellation or timeout.

## Integration acceptance fixtures

Use fake event producers and fake audio. Cover confirmed transitions versus UI clicks, result versus acceptance, and deployment versus a progress estimate. Verify repeat polls and reconnect baseline, identity isolation across revisions, alert precedence, no overlap, queue bound and expiry, late callbacks after mute/hide/cancel, zero volume, missing clip, and watchdog cleanup. A manual audition should play two local recordings without dispatching any event. No runtime fixtures were run for this asset-only release.

