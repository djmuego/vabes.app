# Home no-scroll preflight handoff

Run from the workspace root:

```powershell
node tools/home-no-scroll-preflight.mjs .worktrees/codex-project-interior-1119/.tmp/project-release-checkpoint-1121/release/selected/build.json
```

Pass an optional second argument with the owner-provided JSON handoff. Use lowercase SHA-256 digests. Reference identifiers must point to reviewable evidence.

| JSON object | Fields |
| --- | --- |
| `hubProducer` | `route` (/galaxy/), `hubSha256`, `approvalRef`, `crewManifestSha256`, `crewFamily`, `crewHubSha256` (matches the Hub payload) |
| `installOwner` | `platformManifestSha256`, `selectedManifestSha256`, `hubSha256`, `compositionRef`, `approvalRef`, `origin` (disposable loopback with explicit port other than 7090), `buildIdentityRef`, `syntheticFixtureRef` |

The tool verifies selected project manifest c2c4a9a2, packaged shell HTML d48976fa and navigation revision 134ba890 against the approved evidence. It verifies the Home alias and Projects destination in that HTML, with Hub explicitly separate. It checks handoff shape and cross-owner hash consistency. The reviewer still resolves the references against owner approvals and verifies the served build identity before running the browser checklist. A successful preflight reports DECLARATIONS_PRESENT, not browser acceptance. Exit codes: 0 declarations present, 2 missing or inconsistent handoff, 1 unreadable input or project evidence mismatch.

Current selected package result: project evidence PASS. Exit 2 identifies four missing declarations, two from the Hub producer (Hub payload and bound crew manifest/family) and two from the install owner (approved full composition and prepared disposable fixture). Native browser acceptance remains NOT_RUN. Use home-no-scroll-acceptance-1121.en.md after receiving the approved instance.
