# Three-cue source-to-package checklist

`SOUND-CUE-DELIVERY-EVIDENCE-1120`, 20 November 2026, Asia/Singapore. The original evidence consolidation on sound contract revision `475e47b7cf408e2d9aeacec19a38c36df6d1b863` performed **no new replay, runtime request or source change**. Checked items describe isolated staging only. The separately authorized actual-generation follow-up is recorded at the end.

- [x] Accepted combined HTML: composer `665f860e`, SHA-256 `d48976faf88a6acf5a2ff480f6e8c78b6f43accb5b5968bf3984644401a711ad`.
- [x] Asset manifest: SHA-256 `e3773f5511a588b9a48cc39ff60cebca922ff0901ec9f68d1f6ae6a488081e5a`; cue source revision `a610867d10660bca78514707c09ab5dd4ab0553a`.

## File mapping

For each filename below:

| Step | Exact directory prefix |
| --- | --- |
| Approved repository source | `brand/agents/chat-sounds-1119/` |
| Owner's release-preflight stage | `assets/brand/agents/chat-sounds-1119/` |
| URL | `/brand/agents/chat-sounds-1119/` |
| Package destination | `<installation>/app/brand/agents/chat-sounds-1119/` |

The dispatcher receives `<installation>/app` as `appDir`; a root-level package `brand/` directory alone does not satisfy the URL contract. Preserve exact case.

| Filename | Bytes | SHA-256 |
| --- | ---: | --- |
| `mic-ready-soft.wav` | 12,716 | `b9816e5f619b6168459c5158920df827680c292369820f03c65a431a638bf5e4` |
| `message-sent-soft.wav` | 9,260 | `a5573cb22392fdecb8f5aaa6943e8c02c279a2dd99fb164e32247503be149668` |
| `notification-soft.wav` | 21,548 | `97bf9354c54093fd71e64d04a2679040ea52e1bd0727b5c60057851d0632789d` |

- [x] Recorded package contract: all three return 200, `audio/wav`, matching body length/hash; PCM mono, 16-bit, 48 kHz. Missing file is 404; corrupt cue refused; POST is 405; unlisted/wrong-case paths do not match. Candidate dispatcher SHA-256 `35b7749f320c7eb026cb3496737ce34863840457f1f08f708d27f4e0c00effc5`.

## Recorded behavior acceptance

| Check | Required result already demonstrated | Existing evidence |
| --- | --- | --- |
| One confirmed send | Pending/busy quiet; explicit `r.ok === true` plus persisted ID sounds once; same ID/failure/null/ambiguous response quiet | `contract.test.mjs:60`, result `confirmed-send-dedupe` |
| Real readiness hook | Actual native `onstart`, or actual local-recognition running graph plus accepted nonempty STT ID, emits one cue; optimistic launch, duplicates/rearm/stale callback quiet | `contract.test.mjs:85` and `:97`, results `native-ready-session-dedupe`, `local-ready-after-ack` |
| Send/mic mute | Muted IDs consumed; unmute does not replay; only a future action sounds | `contract.test.mjs:107`, result `mute-consumes-source-ids` |
| One notification | Baseline quiet; fresh count once; replay quiet; previous success owner never called; existing 10-second gap retained | Release-wire `probe.mjs:177`, check `single-status-owner-existing-gap` |
| Notification mute | Muted count quiet; enabling sound and repeating it remains quiet; presence-off refusal also does not queue history | Release-wire `probe.mjs:183`, checks `mute-no-delayed-replay`, `actual-presence-policy` |

The 11/11 installer-contract and independent 11/11 results are recorded in adjacent `results.json`. Notification assertions belong to the earlier release-wire **21/21 and independent 21/21** evidence in `../chat-event-sound-release-wire-1120/`; its raw browser record is `.tmp/chat-event-sound-release-wire-1120/browser-results.json` in the sound worktree. Both navigation flags passed. Audio/media/STT were stubs: “real readiness” means the actual source hook, not physical microphone or acoustic acceptance. No new voice/browser review is claimed here.

## Staging versus installation

- [x] Recorded staged delivery: exact bytes served successfully by the isolated candidate handler.
- [ ] Installed delivery is **not accepted by that staging result**. In the run recorded at **2026-11-20 20:52:55.837 SGT** (`12:52:55.837Z`), existing `.tmp/project-release-browser-1120/installed-preflight.json` in the canonical root reports all three cue URLs returning **404** from `127.0.0.1:7090`. The same record reports successful staged responses. This is a historical observation, not a new present-time check.

## Single release-owner dependency

- [ ] The installer/release owner must identify the authoritative main-app package target, promote the reviewed dispatcher and include the three exact files at the app-relative destinations above; then obtain installed URL and acoustic acceptance under its authorized release procedure.
- [ ] Before generated rebuilds, reconcile minimal sound hooks into `app/owl-dashboard.js`, `app/lib/chats-voice-controller.mjs` and `app/lib/chats-local-recognition.mjs`; retain the approved sound module closure/generator. Dashboard also has unrelated idle-walk/desktop-hero drift, so choose its baseline explicitly. See adjacent `inventory.json` and the existing release-wire `report.en.md` for the exact source/build inventory. No wholesale source replacement or new competing sound implementation is proposed.

Evidence integrity: `inventory.json` SHA-256 `9fbb56b2f7d658bfb3948b16c7150554a1c885b8f0efa276d63da04237949011`; `results.json` `48dc13a42cab3a70c0eb908c08b1a252998c64f84c6396e28811ff9ef3bf3866`; existing release browser JSON `9aa1e32605e39717fceb8702cc5ad4489c873ad46599e116015b23658fa0eb3e`; historical installed-preflight JSON `3c3e0719a8ee7f756f6e332286cb8887be8adf157f408fbd1f679896f649c0a1`. The initial consolidation task only read those records. Shared UI, adapter, Cursor K cycle/queue/other claims, providers and runtime were untouched.

## Actual-generation follow-up: SOUND-SOURCE-GENERATION-PARITY-1120

- [x] The pinned 25-file package manifest `83794f3c…` already includes the three source overlays. A new competing source patch is unnecessary.
- [x] Both unchanged generators from Git `665f860e…` ran in an isolated 45-file source copy. Without overlays, readiness/publisher disappear; with the packaged overlays, **9/9 focused checks pass**. The actual generated Hub equals the released block; confirmed-send, one mount and runtime are retained byte-for-byte. Regenerated source confirms send once and actual native/local readiness; notification deduplication/mute remains correct. Repeated generation is identical; all 25 package entries remain unchanged.
- [ ] Full dashboard parity remains the generator owner's blocker: generated source `800bec39…` differs from accepted embedded `a0b17d72…` because of the existing broader idle-walk/desktop-hero baseline. Reconcile that baseline before full source/page acceptance. This is separate from the proven sound-hook retention.

Exact fixture, pins, scope limits and results: `../sound-source-generation-parity-1120/report.en.md`. No package/shared HTML/runtime change or new installed-route observation was made.
