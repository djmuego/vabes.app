# PROJ-PROVIDER-1 — the owner picks the executor of a cycle: Cursor, Codex or Claude

Priority: P0 (owner task of 2026-11-11, confirmed by the owner to the architect on 2026-11-18) · Area: Add project form, project and cycle settings, cycle provisioning · Strong reviewer required: the task creates cycle folders and launchers · Global rules: `00-README.en.md`, `..\lanes\LANES-RUN.en.md`

## The owner's task (BOARD, verbatim)

> 2026-11-11T09:00+07:00 OWNER TASK PROJ-PROVIDER-1 (P0, owner Alex via chief architect; lane: Codex coder 1000 or Cursor K 1002, whichever is free). GOAL: inside a project, owner picks the AI executor per cycle: Cursor, Codex or Claude (+ model). Today the Add project form and project cycles only allow Cursor, although projectRegistry cycles already carry `provider`. SCOPE: (1) Add project form + project/cycle settings: provider select (cursor|codex|claude) and model field per cycle, reusing the existing legacy loop templates for codex (lanes 3/8/12) and claude (lanes 4/9/13); (2) provision a cycle folder + launcher per provider, no hardcoded paths, no secrets; (3) provider can be changed on an existing cycle only while it is stopped; (4) connection status per provider (configured|missing) shown next to the select, missing provider disabled with reason. OUT OF SCOPE: no auto-start, no stop actions, no change to existing lanes 1-1003. ACCEPT: owner can add a test cycle with Codex and with Claude for PULSATORIA, see it on the board as stopped, start it by hand; tests + typecheck green; guard test that the select never lists a provider with connection=missing as enabled. First step: plan only (PLAN_ONLY) listing files touched, then IMPLEMENT.

## How it runs in the loops

1. **Plan — Lane-C, no code** (queue row "PROJ-PROVIDER-1 plan"): `..\evidence\PROJ-PROVIDER-1-plan.en.md` — the files to touch with `file:line`; how a cycle record carries `provider` and `model` today (`projectRegistry`); which loop templates exist per provider and what a provisioned cycle folder and launcher consist of; where the connection status per provider comes from (the provider health store of AUD-02 and AUD-12); the order of commits and the test of each; what must not change for the existing lanes.
2. **Implementation — Lane-K**, by that plan, after PROJ-EDIT-1 is READY. Branch `cursor/PROJ-PROVIDER-1`, **stack** on the head of `cursor/PROJ-EDIT-1`: the same form and the same generated block.
3. **Review — STRONG.**

## Notes of the architect

- The lane numbers named in the task ("lanes 3/8/12", "4/9/13", "1-1003") are the numbers of 2026-11-11; take today's from `app/lanes.json`. No existing lane, its folder, its config or its launcher is changed.
- A provisioned cycle starts stopped and stays stopped; nothing is started by this task. In tests, folders and launchers are created only under a temporary folder; no test writes into a real project or into `_ПУЛЬТ`.
- Templates carry no machine path and no secret; the model is a field, not a hard-coded name; the default arguments of a new Codex or Claude cycle are the ones of the existing templates, copied, not widened.
- A provider whose connection is missing is shown disabled with the reason; the guard test of the task covers it.
- "typecheck green": no typecheck step in this repository; say so in the READY line.
- Owner-present acceptance after apply: add a test cycle with Codex and one with Claude to PULSATORIA, see both on the board as stopped, start one by hand.
