# Release asset routing candidate

The combined offline release needs two local-voice modules and three cue files. The running Vabes returned 404 on all five routes at the previous preflight. This candidate extends the existing dashboard browser asset dispatcher with just those five URLs. The monitor already calls that dispatcher before Hub routes, so the routing proposal needs no monitor call-site change. Existing module responses are preserved.

The candidate and test in this folder are isolated. The base `app/lib/dashboard-browser-modules.mjs` SHA-256 is `9e046535788cecb95004dd3e709cc81467388ef7b6e39cd7a6d517ded47cfc87`. Tests read the exact release-preflight manifest at SHA-256 `e3773f5511a588b9a48cc39ff60cebca922ff0901ec9f68d1f6ae6a488081e5a`, exercise actual staged files through the candidate handler and run the previously prepared MIME/length/digest probe.

Run from the Vabes root:

```powershell
node --test docs/audit-2026-11-11/evidence/release-static-candidate-1120/delivery.test.mjs app/lib/dashboard-browser-modules.test.mjs
```

## Next release-owner handoff

Recheck the production dispatcher preimage and promote the reviewed delta to `app/lib/dashboard-browser-modules.mjs` only in the release branch. Have the package owner supply the manifest's exact five staged files at `app/voice-cpu-pilot/{message-playback,client}.mjs` and `app/brand/agents/chat-sounds-1119/{mic-ready-soft,message-sent-soft,notification-soft}.wav`. Pin the package build and case-sensitive paths. Run the existing loopback probe against the separately authorized installation, then validate the page. Asset routing alone does not install or validate the CPU worker endpoint, reload the running monitor, or verify Mac runtime playback.
