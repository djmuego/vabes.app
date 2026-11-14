# Candidate dossier: Vibe / Business + Obsidian methodology

**State:** quarantine candidate only. This file is an inventory and review handoff, not an `entry.md`, `audit.md`, `approved` decision, `safe` verdict, learner release, installation, or project migration. Keep `library/method/vibe/` frozen. Do not list this candidate in `library/INDEX.md`.

## Provenance and intended use

- Local source: `library/method/vibe/README.md`, `manifest.json`, and `vibe-methodology-1.0.0.zip` in `D:/project/vabes.app`. The README calls this a frozen edition dated **2026-11-10** and directs readers to `.business/Методика Vibe — полный пакет для базы знаний.md`.
- Origin described by the local guide: an owner-authored project method organized around a business layer, Obsidian source/wiki pages, project modules, bounded tasks, evidence, and owner acceptance. The original 2026-11-01 source is preserved separately; the Vabes v2 adaptation is optional, not an automatic replacement. These are local provenance claims, not an independent authorship or rights audit.
- Existing draft seed plan `plans/knowledge-library/04-validation.en.md` calls this `vabes-business-obsidian-method`, version label `1.0.0`, content mode `methodology / template`, and explicitly requires actual rights and artifact hashes before publication. The newer approved catalog has `skill|mcp|plugin|prompt|mod` types; a curator must choose a valid type or revise the taxonomy before creating an entry. No type is assigned here.
- Likely initial audience: internal project architects and the owner. The package also contains a client-facing explanation and is proposed for a future learning library, but learner suitability and public distribution are **unverified**. Proposed catalog `audience` and `kid_safe` values must await review.
- `source_url`: no public canonical URL established by the package. Local paths are evidence, not a substitutable remote source URL. `pinned_ref`: `1.0.0` is the package version label; exact bytes are pinned below by SHA-256. No repository commit/ref was established by this inventory.

## Local artifact inventory and integrity

`manifest.json` lists 11 payload files. Read-only SHA-256 recomputation found **11/11 local files match** its recorded digests. The ZIP contains those 11 paths plus the manifest; read-only hashing of the ZIP payload found **11/11 payload entries match** the manifest. This confirms integrity against the local manifest, not provenance, safety, license, or public suitability.

| Local path relative to repository | SHA-256 |
| --- | --- |
| `.business/Методика Vibe — аудит и развитие 10.11.md` | `fa6848a35ee08291fb4b32e40b0f3876089c2491f773bc78029af25ed889ac31` |
| `.business/Методика Vibe — для архитектора проекта.md` | `f637419b3b6915708c7919d6be9edb608c3ea87e84ef4729459803d1a53db5d5` |
| `.business/Методика Vibe — для клиентов.md` | `7ce25caba2650eb7ed006fa153736b249d317736793461c683da1c081e99c0a1` |
| `.business/Методика Vibe — полный пакет для базы знаний.md` | `e263e7606e9b52a0efe8ae4045e793ac6f3c301609b030e2a5f45e6fb5561131` |
| `Obsidian/10 Продукт/Методика Vabes v2 — управляемая AI-разработка.md` | `128dd72235058a11d93749178a9c9b8835b150d10e8cc9b6dc94e041da893def` |
| `Obsidian/90 Источники/Методика ведения проекта — исходник 01.11.txt` | `5a244b240f2e2179c76a7df606cc098d16891ebd58d4ed56e44fa6a14c7d12d0` |
| `Obsidian/90 Источники/Методика ведения проекта — оригинал 01.11.md` | `46572f18cea58fc321a9d4ce9995a70edae222b434b53ce7872dbca9248feb62` |
| `library/method/vibe/README.md` | `f0aa08885f44a6cda4b5e05f1f6767fe1fadd0c4345da0f2923cea6c3a24d8ec` |
| `library/method/vibe/agent-role.en.md` | `f9ecde92b83596e34507b2b3985f55c90c99ea0f13a555f3c8e1d3cb1685e9f4` |
| `library/method/vibe/пример-modules.json` | `20bcd643d9912ac3715413f024ed6533202da74f111f5e0cd8868260b74396ec` |
| `library/method/vibe/шаблоны.md` | `f41d448efab1ed9748f7857766297971abd64559550510b946065e7f571ded0a` |

Additional package artifacts: `library/method/vibe/manifest.json` SHA-256 `12426b0b1bb6aa4715314a5376f5b540d466e1ca7ba26cd8f08420041b8b7f89` (2,124 bytes); `library/method/vibe/vibe-methodology-1.0.0.zip` SHA-256 `883f97dfea63c0b7ed0e5f96c3fe44b7916aca0cfc750baf0490749b7e3287ea` (41,307 bytes). The manifest does not list itself or the ZIP. Verify the ZIP and manifest digests again for any future distribution build.

## Activation, cost, and permissions still to establish

- The README and guide describe **manual** selection/copying of templates, no automatic project migration, no installation, and no cycle start. The ZIP inventory contains Markdown, text, JSON, and a manifest, with no executable installer in this package. These observations do not verify behavior of a future binding or host application.
- Likely `always_on_tokens: 0` while the package merely sits in the library. This is an inference, not a measured value; count the actual system/context attachment for a chosen host and record `session_cost` before activation. Loading the entire method on every prompt may be costly.
- No package hook or postinstall command is declared in the reviewed README/manifest (`hooks` and `postinstall_scripts` likely `none` for the static package). Inspect all supplied documents and the proposed host binding before using those values in an approved entry. Any future `@every_prompt` hook implies `session_cost: high`.
- No universal `disable_command` is established. A future binding needs an exact project-scoped unbind/rollback instruction and proof that it does not delete owner documents. Human selection and dry-run precede any copy into an active project.

## Rights and learner-safety gaps

- No `LICENSE` file appears in the local package inventory, and the reviewed package description does not establish a redistribution license or actual `license_conditions`. Owner authorship described in local prose is not itself a public grant. Do not claim `vendored: true` or publish the archive until the owner/rights holder confirms permitted use, redistribution, attribution, educational terms, team-size restrictions if any, and whether a license copy is required.
- The package contains client and architecture guidance and historical links to files outside the ZIP. A future curator must inspect all content, links, examples, and external dependencies for prompt injection, unsupported claims, data collection instructions, and age suitability. The package itself says historical links may not resolve outside this repository.
- None of the required learner-safety checks has a documented human verdict for this exact package: account/sign-up/email/social profile; learner personal data and analytics/tracking; mandatory third-party service gate; ads/referrals/monetization; stranger chat/community; human age-appropriateness review. Keep `kid_safe` unresolved and do not show this candidate to learners. A static read-only package is not proof that every referenced workflow satisfies these conditions.

## Next human review

1. Confirm the rights holder, a source URL or approved local-source policy, the exact license and use/redistribution conditions; decide whether public vendoring of the ZIP is permitted.
2. Recheck every file and ZIP/manifest hash against the approved distribution root. Diff any later version before carrying forward an old audit.
3. Read the full original, v2, client and agent-role texts for instructions, linked dependencies, privacy claims, age suitability and differences; independently review any claims about live Vabes behavior.
4. Choose a valid new-catalog type, audience, context attachment strategy, measured `always_on_tokens`, `session_cost`, exact hooks/postinstall value and safe `disable_command`.
5. Run a bounded manual pilot on non-sensitive sample material, record evidence and limitations, then have an independent curator record the audit and owner/publisher decide whether an `entry.md` can be created. No approval follows automatically from this dossier.
