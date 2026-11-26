# Release preflight: installed voice and cue asset routes

On November 20 at approximately 19:46 Singapore time, the working monitor returned HTTP 404 for both pinned local-voice modules and all three cue WAVs. The primary HTML digest also differed from the accepted combined candidate. This is a concrete installation blocker. The independent browser and voice GO verdicts remain valid for the offline artifact they reviewed.

The read-only probe checks five fixed loopback URLs for HTTP 200, the expected media type, byte length and SHA-256. The accepted input is the UI owner's `release-preflight/assets.json`, SHA-256 `e3773f5511a588b9a48cc39ff60cebca922ff0901ec9f68d1f6ae6a488081e5a`, paired with HTML SHA-256 `d48976faf88a6acf5a2ff480f6e8c78b6f43accb5b5968bf3984644401a711ad`. Four additional manifest rows are build-time bundled modules and are not fetched by this gate.

From the Vabes root, run:

```powershell
node --test docs/audit-2026-11-11/evidence/release-asset-routes-1120/probe.test.mjs
node --input-type=module -e "import fs from 'node:fs'; import {inspectReleaseAssetRoutes} from './docs/audit-2026-11-11/evidence/release-asset-routes-1120/probe.mjs'; const result = await inspectReleaseAssetRoutes(JSON.parse(fs.readFileSync('.worktrees/codex-project-interior-1119/.tmp/project-composition-1120/release-preflight/assets.json', 'utf8'))); console.log(JSON.stringify(result, null, 2)); if (result.state !== 'ready') process.exitCode = 1"
```

## Next isolated handoff

The project UI release owner can prepare an exact routing and package proposal in fresh scratch files, preserving the reviewed page and assets. Use the existing static server and a constrained allowlist for these five files. Show which sources are missing from the authoritative package input and verify actual GET bytes in disposable staging. Keep Windows and Mac path case parity. Rerun the independent browser package acceptance on the resulting exact pin. The voice worker endpoint and model installation require separate verification. The route gate does not exercise synthesis or modify the working monitor.
