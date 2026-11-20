# Independent staged package verification

The archived base manifest `83794f3c…` uniquely identifies 25 regular files including the accepted HTML `d48976fa…`. The background variant manifest `9a2f0e4e…` identifies two files and pins the same base manifest and HTML. Both file sets, byte counts and streamed SHA-256 digests match. The base declares the `/api/tts` CPU route on loopback. The background variant is an overlay with its own HTML and patch.

`node --test docs/audit-2026-11-11/evidence/staged-package-verify-1120/verify.test.mjs` passed 4/4. The test suite includes an incorrect manifest pin and rejects traversal, Windows case aliases and overriding the manifest. No package files were modified.

Independent browser reviewer handoff: the specific remaining candidate is the background overlay `d09fbad1…` on base `d48976fa…`. Reuse the accepted base evidence. Test tab switch/minimize through completion, manual Stop and return to a named chat on the same overlay in an independent disposable replay. The packaging/permissions owner retains real installed delivery. Defer heavy browser work when available RAM is below the existing machine-slot threshold. No browser launch, live install, runtime mutation or paid provider was part of this verification.
