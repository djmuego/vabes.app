# Integration acceptance entry for the unattended Codex lane

Task: `INTEGRATION-UNATTENDED-PREFLIGHT-1121`, 2026-11-21 (Asia/Singapore).

**Readiness: offline checkpoint READY; integrated candidate WAITING.** The next unattended action is an exact-source offline recheck only. This entry does not authorize starting a managed Vabes cycle, enabling ACP, deploying, calling a provider, or querying DNS. Terminal implementation stays with its plan owner.

## Ownership and authority

Checked BOARD before writing. This task owns only this new evidence file, its own local fixture/receipt, and append-only BOARD entries. The page/release owners retain composition, `ACP-PILOT-1-ACCEPTANCE-1121` Chat 2 retains installed one-chat acceptance, and the terminal owner retains W211 / CURSOR-TERMINAL-EMBEDDED-2CHAT. `COMPOSED-VABES-ACCEPTANCE-1121` is a separate completed checklist handoff; its missing whole-build and rollback identities remain open.

No shared product file was edited. No live application, MCP, ACP, DNS or provider request was made. No cycle, process, switch, credential, registry or installation state was changed.

## Three independent verdicts

| Lane | Verdict and boundary |
| --- | --- |
| Local MCP project scope | **Scoped GO** for the previously observed single-project status/tasks/cycle reads. The Hermes receipt records 15 own-project tasks, own cycle 19, a WebMoon refusal and only `pulsatoria` in the unfiltered MCP list. Its knowledge root was a claims directory, so this does not accept registered-project file/knowledge delivery. Primary source has the project/path guards as untracked files and lists writable `vabes_project_note`; fully read-only tool exposure must come from the separately pinned MCP chain. Chief and other-client acceptance are not implied. |
| ACP Stop, continuation, final response, CLI fallback | **Source/offline GO; installed composition WAITING.** Existing 165455e2 Stop-chain receipt is 9/9 and focused receipt 160/160. The additional adapter-only scenario below passes 6 controls and catches unsafe retry mutation. The installed UI, history/final restoration, audio Stop and complete switch-off rollback are not accepted by this small fixture. Prior owner-accepted live 1e410e3 is a separate revision and retains its raw-MCP-result visibility limitation. |
| Cloudflare DNS | **HOLD.** No exact approved zone, implemented zone-bound connector or allowed/foreign-zone read receipt was found in the reviewed source/accepted records. The business plan describes the future one-zone DNS Read pilot. Never infer a zone from the domain or run a DNS check from this entry. |

## Exact composition and rollback identities

Current named Git refs were rechecked, without checkout or merge:

| Component | Exact pin | Meaning |
| --- | --- | --- |
| MCP read chain | `706f3ed36601d55da8967c2aea9165e53989d5a3` | Separate MCP base required before ACP composition. |
| ACP Stop-link candidate | `165455e292bd33048ae9d3cd3cebdb12db40533f` | Compose this candidate, incorporating parent integration `d5fe1dc59cef43cc233c15fb4680df509ce4eb1c`. |
| Existing Line A release | `b1e9cdebddd7334c16ff50525d1d42e972810712` | Contains the conversation page; not the complete ACP build. |
| Last handed-off ACP page manifest | SHA-256 `c1f58aaf3befefa7f465b993a344c368d54e3ec5c6bdc8f6459ffc98b29461f3` | `ready/build.json` explicitly says `serverComposed: false`. |
| Its page payload | SHA-256 `c13a24dd5039740cf963df4423a854fce5c6fae283e71c683b4048f50eb8eee1` | Prior independent page review NO-GO for a final referenced by messageId without inline text; do not promote it. |
| Released final-restoration fix | `14b691101326f529feb3eb0e59fdfc7639add1a8` | Page owner must apply/reconcile `acp-page-final.patch` and hand off a new accepted page pin. |
| Latest voice fixture head observed | `d3817dcd8839a35766ce4b0b62a5089e4917458e` | Piper late-response/abort fixture evidence, not a complete page build. |
| Prior intermediate Line B composed monitor | SHA-256 `2c9f3029d4855b6e1bc758f2b4049353969e3b9f739a269aa1cf5c0e6d4b6dbe` | Historical composition receipt only; valid only for its exact inputs and not a hash of the final package. |

**Required composed SHA: NOT PROVIDED.** The release owner must supply one approved complete artifact ID and manifest SHA-256, source revision, effective page/client/server/MCP/voice hashes and a disposable target. Moving branch `codex/project-interior-1119` was at `c2eeeb57e066aa265a8a83a4536f297f4faa1a03`; this is not a substitute for a release artifact digest or acceptance.

**Required whole-build rollback SHA: NOT PROVIDED.** The owner must bind the known-good artifact and SHA-256, exact target preimages and a verified restore receipt to the same composition. Existing menu-only rollback `917e2808db304dbc1161bccec588e766043256e542a99a8b046528c72894a18c` covers its menu preview, not the full ACP candidate. The page's recorded parent HTML is `d48976faf88a6acf5a2ff480f6e8c78b6f43accb5b5968bf3984644401a711ad`; neither is an authorization to roll back the current installation.

Retained installed reference: client `a159b5963b7d`, source HTML SHA-256 `ccd1cb9ff3cc2416b8e2aeb56bd7e958254bb7afddc627b8a3a5ab85c07cfbca`, from prior accepted evidence. No fresh runtime query in this task.

## One completed scoped offline test

Fixture directory:

`C:/Users/alex/Documents/Codex/2026-11-19/vabes-board-cursor-13-18-11/work/integration-unattended-preflight-1121/`

`check.mjs` evaluates only a byte-exact, dependency-free copy of `165455e2:app/lib/acp/acp-conversation-executor.mjs`, SHA-256 `030dee88f0885a15aad585f5d7816fea533387bd929d76c10d626dd2a62a359f`. Registry and CLI are injected in-memory functions. Node permissions deny child processes and filesystem writes; only this fixture directory is readable. No installed agent, shell, HTTP server or real project directory is opened.

Result: **PASS, six controls**, Node v24.20.0, assertion phase 13 ms, peak RSS 53,384 KiB. These are one adapter-boundary scenario, not six end-to-end tests:

1. A partial ACP answer followed by peer failure makes zero CLI calls.
2. Stop passes the original abort signal to the fake registry and does not fall back.
3. A following adapter turn returns its own clean final with the same project/chat identity.
4. Pre-dispatch unavailability falls back exactly once in the registered folder, overriding untrusted caller cwd and retaining the fallback mark.
5. A job already cancelled with the route off invokes neither executor.
6. Missing registered folder fails closed, even with caller cwd present.

Sensitivity control: an in-memory mutation that retries a started failed turn on CLI is caught by `started-failure-must-not-replay`. Product source and copied source are unmodified by the mutation. The fixture does not test agent-session persistence, conversation storage/SSE, browser final callbacks, microphone, playback or installed rollback; existing receipts cover their stated scopes separately.

Re-run the single lightweight command from PowerShell:

```powershell
& 'D:\project\tools\node\node-v24.20.0-win-x64\node.exe' --permission '--allow-fs-read=C:\Users\alex\Documents\Codex\2026-11-19\vabes-board-cursor-13-18-11\work\integration-unattended-preflight-1121' --max-old-space-size=64 'C:\Users\alex\Documents\Codex\2026-11-19\vabes-board-cursor-13-18-11\work\integration-unattended-preflight-1121\check.mjs'
```

Expected exit 0, `result: PASS`, six PASS controls and mutation `CAUGHT`. A pin mismatch or assertion failure stops this lane; never substitute a moving branch silently.

## Memory gate and next shift

This task observed 3.75 GiB free against the documented 4 GiB heavy/browser threshold. No machine slot was acquired and no broad suite or browser was launched. The small isolated fixture used about 52 MiB peak RSS. Recheck memory and the machine-slot gate before any later heavy validation; another chat's earlier free-slot observation is not a reservation.

**Next step:** the existing release/page owner adds one BOARD handoff binding the complete composed artifact/manifest SHA-256, corrected page and all runtime pins, disposable target and verified whole-build rollback. The next shift can rerun the pinned offline fixture while waiting. Keep the acceptance state WAITING and Cloudflare HOLD until their separate prerequisites are evidenced; this task does not create or start an unattended live cycle.

Evidence reused: `ACP-STOP-LINK-1121.en.md`, `ACP-PILOT-1-composition-handoff.en.md`, `ACP-RELEASE-HANDOFF-1120-review-d5fe1dc-independent.en.md`, `hermes-mcp-final-results-2026-11-21.en.md`, `composed-vabes-acceptance-1121.en.md`, and BOARD entries PROJECT-ACP-PAGE-ENTRY-1121 / VOICE-PIPER-ABORT-1121 / INTEGRATION-ACCEPTANCE-THREE-LANES-1121. Machine-readable checkpoint and exact local fixture/evidence hashes are in the user-workspace output `outputs/integration-unattended-preflight-1121.json`.
