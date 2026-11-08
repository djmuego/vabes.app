# BATCH-START-SMART-DEFAULTS — auto-pick lanes/cap in «Запустить…», close + toast on success

Owner of spec: Vabes architect. Implementer: K. Reviewer: C. Date: 2026-11-03. Priority 2 (UX, not blocking queue A/B/C).
Decision: owner order 03.11 (direct chat). Scope: `#batchControls` dialog only (opened by header buttons `#startAll` / `#stopAll`).

## Problem (observed 03.11, live dialog)
Every time the owner opens «▶ Запустить…» he has to: (1) manually tick which of the ~16 lane checkboxes (`[data-bc-lane]`) to start, reading each row's status text himself to skip ones already showing «дневной лимит» or HOLD; (2) manually type a number into `#batchCap` ("Итераций каждому выбранному циклу") — it always resets to a flat default. After pressing «Запустить выбранные (N)», the result appears as plain text inside `.batch-result` (role=status) and the dialog stays open; the owner doesn't know what to do next.

## Target behaviour
1. **On dialog open**, pre-check every lane row whose current status text is NOT one of: «дневной лимит», a HOLD/owner-pause state, or any state the existing mass-action logic already treats as unavailable (the groups already disable mass-start for HOLD rows — reuse that exact eligibility check, do not write a second one). Do not change eligibility rules themselves, only the default checkbox state. Update `Выбрано: N` and the action-button counts accordingly on load, same as a manual click would.
2. **`#batchCap` default:** stop resetting to a hardcoded `30`. Remember the last value the owner actually applied (per vendor/model group if that scoping already exists, otherwise globally) in the lane-limits store and pre-fill it next time the fieldset is shown with a group selected. If no prior value exists, keep today's current fallback. The owner can still edit it before pressing «Применить лимит»; this field's own "Применить лимит" action is unchanged otherwise (no auto-submit of a limit change without a click).
3. **On a successful «Запустить выбранные» / «Остановить выбранные»:** show the result as a short toast using the existing header notification component (`owl-event-comic`, the same bubble already used for messages like «память: свободно 3.8 ГБ…») instead of (or in addition to, if `.batch-result` is reused by other flows) the inline text — one line, plain language, e.g. «Запущено 4 цикла», «Остановлено 2 цикла», errors still shown. Then close `#batchControls` (`.close()` on the dialog) shortly after the toast is shown (short delay so the number is readable, e.g. same timing the comic bubble already uses elsewhere) instead of leaving it open.
4. A result with partial failures (some lanes started, some rejected — e.g. race with a guard STOP written meanwhile) still closes the dialog; the toast lists the count that actually succeeded, failures are not silently dropped — point to the lane card / log for detail rather than blocking the toast with full text.
5. No change to what counts as eligible/HOLD/daily-limit, to the actual start/stop/cap network calls, or to manual re-opening and re-checking boxes by hand (still fully possible — this only changes defaults and the post-action UX).

## Slice (one claim, worktree only)
- **BATCH-DEFAULTS-1.** Find the existing per-lane status/eligibility source that already renders «дневной лимит» / HOLD text and already disables mass actions for some groups (reuse it, don't duplicate); find the `owl-event-comic` toast helper and its existing show/hide/timing API (reuse it, don't build a second toast). Wire pre-check on dialog open, remember-last-cap storage (small, e.g. localStorage-equivalent used elsewhere in this codebase if one exists, or a tiny JSON file next to the other local state — match whatever pattern `telegram-settings.mjs`/lane config already use, no new storage mechanism), toast + close on success. Add/extend a browser-side test or the existing dialog test file for: eligible lanes pre-checked, ineligible lanes left unchecked, cap pre-fill from stored value, toast shown + dialog closed after a successful start with a mixed success/failure batch.
- No server route changes; no change to daily-limit semantics themselves.

## Acceptance
- Opening «▶ Запустить…» with today's live data pre-checks the lanes that are not at daily limit / HOLD, leaves the rest unchecked, exactly matching what the owner would have picked by hand from the status text.
- `#batchCap` is pre-filled from the last value the owner applied, not a hardcoded number.
- A normal start/stop closes the dialog within a couple seconds of the toast appearing; the owner is never left looking at an open dialog with no next step.

## Out of scope
Home/Galaxy, changing what the daily cap means, changing HOLD/guard semantics, a new notification system (reuse `owl-event-comic`).

## C decision addendum — provider/model cap key (2026-11-06)

This is a bounded clarification of the NO-GO fix, based on the current root BATCH_UI source (`app/index.html`, `modelKey` and the cap field). BATCH_UI defines a model group as `JSON.stringify([l.vendor, l.model || ''])`; its filter is explicitly used to configure that model across projects. The existing global key `batchControls.lastCap` therefore allows one provider/model group's saved cap to overwrite another.

Decision:
- Replace the global key with a deterministic helper such as `batchCapStorageKey(vendor, model) => 'batchControls.lastCap:' + JSON.stringify([vendor, model || ''])`, matching the existing `modelKey` tuple exactly. Do not include project in the key.
- In the later UI wiring slice, read/write the remembered value for each selected provider/model pair. Applying one cap to lanes from multiple pairs stores that value under each distinct pair. When the active selection has one pair, prefill from that pair; when there is no single pair or no saved value, use the existing fallback `30`.
- Keep this correction limited to the pure helper and its tests until the exact BATCH_UI source claim is released. The later integration must wire the helper at the actual dialog read/write call sites and test the modal behavior; a pure helper alone is not runtime delivery.

Acceptance for the pure slice: the same provider/model pair maps to the same key across projects; changing provider or model maps to a different key; same-pair remembered-cap round-trip works; absent/invalid storage still returns `30`. Preserve the existing start eligibility and network behavior.
