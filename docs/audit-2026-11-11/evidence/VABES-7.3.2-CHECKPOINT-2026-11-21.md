# Vabes — 7.3.2 Release Checkpoint & Horizontal Menu Test Build (2026-11-21)

**Owner:** Vabes architect (Codex project UI release packaging)
**Status:** DOCUMENTATION — read-only evidence pull; no install/cycle/control/production change.
**Checkpoint:** `PROJECT-RELEASE-CHECKPOINT-1121` (done)

---

## 1. Release checkpoint summary

| Item | Value |
|---|---|
| **Product version** | **7.3.2** |
| **Base composer revision** | `665f860e214fbfb646fa4467dd0e5f1dec0ed04d` |
| **Result revision** | `3246a8c8015b3420741909b4ed7a58582cf4e198` |
| **Selected payload** | 15 files (delta for complete distribution) |
| **Horizontal navigation R2 Git revision** | `134ba890f4d6f95bbb95b2d46080f173284f5ae0` |
| **Installed build** | **NOT exercised** (offline packaging only; no browser/HTTP/installed session) |

### Selected elements
| Item | SHA-256 / revision |
|---|---|
| `selected/manifest` (`build.json`) | `c2c4a9a210352670c857d1f16c60e8680c27ddbec8654fc8da24ee00d49171fb` |
| Base package (25 entries, provenance + generator inputs) | `83794f3cb1a2775dd527c7bc991ed31265a3b44a7aadae0289f630a79eb686bd` |
| Horizontal navigation R2 | `134ba890f4d6f95bbb95b2d46080f173284f5ae0` |
| Combined accepted page (`selected/payload/app/index.html`) | `d48976faf88a6acf5a2ff480f6e8c78b6f43accb5b5968bf3984644401a711ad` |
| Dashboard dispatcher | `35b7749f320c7eb026cb3496737ce34863840457f1f08f708d27f4e0c00effc5` |
| Scheduled-silence manifests | `a166c552d23d3c380c16ad7321f629abc95aef56d6349df2c752243391a826a5` / `c71081162bd54c9fcdc6500d8af9b5f4b5d6920175d22284603f900386348ce2` |
| Selected monitor | `d8d998e667d130158a993d9d5d69c3c8fbee60634b209255acbd5b4bea2f754b` |
| Scheduled-silence helper | `85ed42156cfb22b661cc5c5dd4c07d644fe5bf279fc461e998987e7dafabbb5b` |
| Optional guard manifest (`guard-only/build.json`) | `4c12750d42c821a99de1acd5da893a79f3662563cd06735db6f926b1bd88cb56` |
| Optional composed monitor | `658379325b26935d174249cfa78bb75fab77d34a495d3a68e9445bdfaee62e7c` |
| Focused results (`checks.json`) | `6f5da4b9ebebc1bf308c95a79a1560c6411af71832ebcf5b7c6f3588209b6b84` |

---

## 2. Horizontal menu — approved test build

The horizontal navigation R2 Git revision is:
- **Git revision:** `134ba890f4d6f95bbb95b2d46080f173284f5ae0` (selected into the 7.3.2 release payload)
- **Page:** `selected/payload/app/index.html` — `d48976faf88a6acf5a2ff480f6e8c78b6f43accb5b5968bf3984644401a711ad`
- **Guard-stop attribution candidate:** `b610be8d745f0fd5104bb329898fd03fd8d0d7d25d29a207b048187ac2f59124` (clean 3-way merge into `d8d998e6`)

**Status:** The selected build passes all local focused checks (4/4 real-helper fixtures: dead/live projection, timeouts, scheduled-sleep boundary; 5/5 dispatcher status tests). **Browser acceptance is inherited from the identical `d48976fa` page — no independent browser run was performed.**

---

## 3. Grok Piper playback — verified evidence

**Existing evidence check:** The Vabes PROJECT-RELEASE-CHECKPOINT-1121 report (`D:/project/vabes.app/.worktrees/codex-project-interior-1119/docs/audit-2026-11-11/evidence/PROJECT-RELEASE-CHECKPOINT-1121.en.md`) states:

> "The separate background-playback page `d09fbad1`, the ACP pilot and generator rebuild are **outside this selection**."

**Conclusion:** **Grok has NO approved test copy for Piper playback** that is part of this 7.3.2 checkpoint. The background-playback page `d09fbad1` is explicitly outside the selection. The archived `d09fbad1` / Piper overlay path is a separate track requiring:
- **Missing build:** `d09fbad1` (background-playback page) — no SHA provided in the checkpoint; archive SHA-256 is required
- **Path:** `.tmp/project-release-checkpoint-1121/` (release artifacts root) — Piper-specific build not included in `selected/payload/`

---

## 4. Owner handoff and next steps
1. **Alex** retains the release decision (7.3.2 platform base vs 7.3.2 guard-only overlay).
2. **Vabes packaging owner** identifies platform artifact and resolved application directory.
3. **Guard layer (optional):** check for `65837932` (`app/monitor.mjs` optional composed monitor) first; restore `d8d998e6` if withdrawing guard.
4. **Grok Piper:** separate track — archive `d09fbad1` SHA-256 and release path required before proceeding.

---

## 5. Evidence links
- `PROJECT-RELEASE-CHECKPOINT-1121.done`: `D:/project/vabes.app/.dispatch/claims/PROJECT-RELEASE-CHECKPOINT-1121.done`
- Report: `D:/project/vabes.app/.worktrees/codex-project-interior-1119/docs/audit-2026-11-11/evidence/PROJECT-RELEASE-CHECKPOINT-1121.en.md`
- Tools: `D:/project/vabes.app/.worktrees/codex-project-interior-1119/tools/prepare-project-release-checkpoint-1121.mjs`
- BOARD (Vabes): `D:/project/vabes.app/BOARD.md`
- Hermes MCP evidence: `D:/project/vabes.app/docs/audit-2026-11-11/evidence/hermes-live-operations.en.md`
