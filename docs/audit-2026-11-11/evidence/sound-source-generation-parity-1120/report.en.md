# Sound hooks through actual source generation

Task `SOUND-SOURCE-GENERATION-PARITY-1120`. Isolated follow-up to delivery checklist `c4185fc384146e95ac8a596ae20bb766a505a0d1`. **9/9 author focused checks PASS**. Independent read-only code audit found no wiring blocker; an independent execution is not claimed. No production source patch is added: the package owner already supplied the three source overlays. This fixture proves them through actual generation rather than substituting amended text into generated output.

## Frozen inputs and exact generator execution

| Input | Pin |
| --- | --- |
| Existing package `release-packaging/package/build.json` | SHA-256 `83794f3cb1a2775dd527c7bc991ed31265a3b44a7aadae0289f630a79eb686bd` |
| Accepted payload HTML | `d48976faf88a6acf5a2ff480f6e8c78b6f43accb5b5968bf3984644401a711ad` |
| Source revision for frozen generator dependencies | `665f860e214fbfb646fa4467dd0e5f1dec0ed04d` |
| Actual `tools/build-chats-hub.mjs` | SHA-256 `e57043fab3f625259f959508dde8c53c03fbd78e94f5c09c9fec861ce2b32c4e` |
| Actual `app/sync-owl-assets.ps1` from that revision | SHA-256 `03deef60be09ceffbba4ffac99253ac1e94e41c07c65fca50d1e361dae27e021` |

The fixture checks all 25 package entries before and after. It reads 44 frozen source/tool/catalog/bank files from Git, adds the accepted HTML, and writes this 45-file dependency tree only beneath `.tmp/sound-source-generation-parity-1120/source`. The two generators are unchanged. PowerShell runs normally, without `-ValidateOnly`, hidden; TEMP/TMP point at owned scratch for its short-lived syntax validator.

Three actual generation passes run: (1) original Git sources as a negative control; (2) package overlays installed into the source tree; (3) repeat generation to verify idempotence. Both Hub and Owl generators write their real output. There is no post-generation source substitution.

Existing package source overlays used verbatim:

| Package path | SHA-256 |
| --- | --- |
| `source-replay/app/lib/chats-voice-controller.mjs` | `739adfc7df6afca416672e3fc148dc04304ab94ae412a246787efd3a2f6c9483` |
| `source-replay/app/lib/chats-local-recognition.mjs` | `1c67cd49f053efdb86235423b1cb1d94b2af041dd2a6eb08b50d55dd05564927` |
| `source-replay/app/owl-dashboard.js` | `800bec39eed005b966d954332c6e31ba5704a2eecad6cde361568d06bcb53a17` |

## Focused results

- Unamended generation loses actual microphone readiness and the notification publisher, and restores the legacy success playback request. The negative control observes zero new cues and that old request.
- With the three existing overlays, the **actual generated Hub equals the released Hub**: normalized SHA-256 `dd2edbb362249ceaf869e54fe9cba34282d155d028ef634fceba6527765b22ed`.
- The handwritten confirmed-send function, inline approved adapter block and single mount remain byte-identical through both generators. Submit SHA-256 `b8f7bb893d816192188ae9f874e0b67189b24dac9bfe424d9acbb6f62d19ab00`; complete runtime marker block `d403a8d792bc1deef26ed662f113990d1dc44dfa120b568232224a3c42de2036`.
- The actual generated dashboard equals the patched package source, `800bec39…`. Its policy text equals the accepted policy text; publisher/export and single-owner delegation survive. All nine resulting classic scripts parse. Repeating both generators produces byte-identical HTML.
- Reused approved cue fixtures execute the regenerated source: pending/busy sends stay quiet, explicit confirmation sounds once, and a repeated persisted ID stays quiet. Native start is authoritative; duplicate/rearm/stopped callbacks stay quiet. Local capture stays quiet until accepted STT acknowledgement. The actual regenerated notification update publishes once for a new count; repeated/muted counts never replay after unmute, and a future count resumes. Legacy ordinary audio is never called in the amended path.

Devices, transport, storage and rendering are stubs. Notification update runs in a second VM sharing the real adapter's Document, with a fake allowed decision policy; this checks generated publisher/dedup/mute retention. It does not rerun actual presence/cooldown or voice arbitration, which remain covered by earlier release evidence. No browser, physical audio, provider, runtime endpoint, cycle, installation, restart or deployment runs.

## Precise generator-owner blocker

The regenerated dashboard source (`800bec39eed005b966d954332c6e31ba5704a2eecad6cde361568d06bcb53a17`) differs from the accepted embedded dashboard (`a0b17d7258968dfc1ae4e7ff07fcf80d15e8833e3714242cf548e7ea8bc53ddf`). This is the package's existing `fullSourceParity:false`: original source baseline `2fe41b96…` differs from accepted page baseline `6b096d75…`, including idle-walk/desktop-hero behavior outside sound.

**Generator/release owner:** choose and reconcile that dashboard baseline before claiming complete source/page parity. Keep the already supplied sound delta; do not replace the whole dashboard solely to satisfy the sound check. No duplicate sound source patch is needed. The fresh fixture closes actual sound-hook generation retention only.

Fixture HTML after amended generation: SHA-256 `28bbfac1357eff4ebf5326c30e3b18c6f950b7cd45eb3df304531f3854b1339f`; baseline negative-control HTML `b66062e15eadbb4726cc015e9ec38195e6c56d050a899f94cba9dc987076b230`. These are isolated proof artifacts. The accepted package remains `d48976fa…` with all 25 original entries unchanged; no new release candidate is proposed.

## Reproduce and handoff

From `.worktrees/codex-chat-sounds-1119`:

```powershell
node --test docs/audit-2026-11-11/evidence/sound-source-generation-parity-1120/fixture.test.mjs
```

Requires the immutable package above, Git source revision `665f860e`, existing sound contract fixture inputs, Windows PowerShell and Node. No dependency installation is needed. The helper is an isolated generation fixture; it must not be invoked against the shared tree. `fixture.mjs`, `fixture.test.mjs` and `results.json` are adjacent; generated `baseline.html`, `amended.html`, `repeated.html`, source tree and validator TEMP are under the task's `.tmp` directory. Full source hashes are recorded in results.

This task changes only the claimed fixture/evidence paths and adds the outcome to the delivery checklist. Package payload, shared HTML, adapter, author sources, C1B work, runtime and Cursor K cycle/queue/other claims remain untouched. Installed delivery and acoustic acceptance stay separate owner gates.
