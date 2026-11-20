# Approved library catalog — owner contract, 2026-11-10

The owner's 2026-11-10 LIBRARY SPEC supersedes the draft status of the earlier knowledge-library proposal for this bounded repository catalog. It does not activate a curator, install any item, publish a remote service, or migrate the existing `library/method/vibe` package. Preserve that frozen package and the existing application stack registry.

## Layout

```
library/
  README.md
  INDEX.md                  # generated, approved entries only
  quarantine/               # submissions; never learner-facing
  entries/<type>-<slug>/
    entry.md                # front matter and short Russian description
    audit.md                # curator review
  stacks/<slug>.md           # exact approved entry IDs, pinned refs, one-line purposes
```

Required `entry.md` front matter: `id`, `type` (`skill|mcp|plugin|prompt|mod`), `status` (`quarantine|audited|approved|deprecated`), `source_url`, `pinned_ref` (immutable commit SHA or package version), `file_hashes` (path-to-SHA256 map), `license`, `license_conditions` (actual use and redistribution terms), `vendored` (Boolean), `audience` (`learners|teachers|internal`), `kid_safe` (`yes|no`), `session_cost` (`low|medium|high`), `always_on_tokens` (nonnegative estimate), `hooks` (event and frequency, or `none`), `postinstall_scripts` (exact commands, or `none`), `install_scope` (`project|global`), one-line `disable_command`, `audited_on`, `audited_by`, `next_review_on`. English machine field names; Russian learner description. Do not infer license, provenance, safety, or hashes. A hook on every prompt makes `session_cost: high` regardless of the always-on estimate.

Required `audit.md` sections: provenance, license (including usage conditions), code read (exact inspected paths/refs), network/secrets/delete/hooks, prompt-injection check, data collected, kid safety, verdict (`safe|suspicious|dangerous`), conditions. A `safe` verdict is scoped to the recorded pinned bytes and audit date, not a permanent guarantee.

## Publication gates

- `INDEX.md` is built deterministically from `library/entries` and contains only records with `status: approved`, a complete valid audit whose verdict is `safe`, an immutable pinned ref and recorded SHA256 hashes. Never list `quarantine`, `audited`, `deprecated`, malformed, or missing-audit entries. Fail the build on an invalid `approved` entry; never silently promote it.
- A learner-facing projection additionally requires `audience: learners` and `kid_safe: yes`. The `kid_safe` audit checklist passes only if **all** are evidenced: no account, sign-up, email, or social profile required by the material or its services; no learner personal data collected, sent, or stored and no analytics/tracking; no mandatory third-party service gate (including MCP/connector/referral); no ads, referral links, or monetization hooks; no stranger chat/community; human review for age-appropriateness. Internal and teacher entries are excluded from learner pages even if approved. Missing or ambiguous evidence means `kid_safe: no`.
- Record license conditions beyond redistribution, including usage restrictions such as team size, commercial/educational terms, and required attributions. Verify each product's terms against its pinned version and primary license source; never encode an unverified example as a fact.
- `vendored: true` requires distribution permission in the recorded license and a copied `LICENSE` inside the entry directory. Otherwise it is invalid, not auto-corrected.
- Upstream ref, source bytes, hash, dependencies, permissions, or license changes create a new quarantined candidate and a diff audit. Never auto-update an approved record or a stack pin.
- No secrets, provider tokens, or learners' personal data in any library file, generated index, fixture, or report. Review metadata and examples use fabricated non-sensitive values.
- A stack lists only exact approved entry IDs with the exact pinned ref plus one-line purpose. Missing, unapproved, duplicate, or mismatched refs fail validation. No loose URL-only links as stack members.
- The legacy `library/method/vibe` package remains untouched and unlisted until explicitly converted and audited under this contract.

## Split implementation

1. Documentation owner: `library/README.md`, `library/quarantine/README.md`, `library/entries/README.md`, `library/stacks/README.md`. Explain submission, review, statuses, learner visibility, pinned stacks and manual regeneration in Russian. Include a copyable front-matter and audit template in README, without inventing approved materials.
2. Generator owner: `tools/build-library-index.mjs`, its focused tests/fixtures, generated `library/INDEX.md`. Implement strict gates above and deterministic output. No network fetch, install, code execution, audit verdict generation, or write outside `INDEX.md` in apply mode. Offer `--check` for drift and nonzero failure on invalid approved entries or stacks.
3. Architect review: inspect output, test malformed/quarantined/suspicious/deprecated and learner visibility, then define the Library screen and light/dark design using the current Vabes system tokens and Hub light palette. UI changes require separate file ownership after shared app/index claims release.

## Acceptance

With an empty audited catalog, `INDEX.md` shows an honest empty state. A fixture with one approved safe, pinned, hashed entry appears once; quarantine, audited, deprecated and suspicious fixtures do not. A changed upstream ref or hash does not change the approved listing without a new audit. A learner fixture lacking any one kid-safety item or human age review cannot enter the learner projection. Missing license conditions, hook frequency or postinstall metadata reject an approved record; any every-prompt hook requires high session cost. A stack cannot resolve to an unapproved or unpinned entry. `--check` detects edited generated output. No live provider call, monitor restart, project cycle action, marketplace submission or public deployment.
