# VABES-PROJECT-INTERIOR-1119 — N11 review

Reviewer: Lane-C  
Candidate: `codex/project-interior-1119`  
Base: `5f97c9c01271607285f67fd26a45d0251ef41116`  
Head: `bad5939e79e68ae7fea9d252f6d22fbe61e6fbbe`

## Scope review

| Queue requirement | Evidence inspected | Result |
| --- | --- | --- |
| Project interior layout and navigation across desktop/tablet project states | `app/project-interior.css:1-165`; owner patch hunks at `app/index.html:2112` and `25942-26449`; fixture walkthrough `tools/project-interior-fixture.py:162-224`; candidate handoff `plans/project-interior-1119.en.md:5-33` | The styles target the project shell and preserve the rail position and focus on rerender. The fixture covers Vabes and Notes at 1440 and 820 px, plus narrower plan widths. No unrelated shared UI source is in the branch. |
| In-app report entry, day/week navigation, Back/Escape, history, reload and context restoration | `app/report-view.js:3-131`; owner patch hunks at `app/index.html:27199` and `28498`; fixture `tools/project-interior-fixture.py:225-309` | The controller routes the live `#repBtn` and `#settingsDayReport` entries through one dialog; the legacy `#repBtn2` selector is retained and exercised with a synthetic button because the baseline has no such node. URL state keeps the dashboard hash, period changes replace the report entry, and close restores the prior route, focus and scroll. |
| Saving, refresh and PDF printing remain available | `app/report-view.js:43-69,103-109`; unchanged report route `app/monitor.mjs:1745-1749`; existing compact report checks `app/lib/report-compact.test.mjs:1-32`; fixture `tools/project-interior-fixture.py:225-309` | The report frame retains its save and refresh handlers; its existing print button calls print in the report frame, and the existing print CSS hides the toolbar. The fixture asserts only the frame receives `beforeprint` and checks both save actions. |
| Exact shared-page integration patch | `tools/prepare-project-interior-integration.mjs:1-87`; six owner-patch hunks, single file `app/index.html` | Patch SHA-256 `f465b34019c5b60dcede93a9d5f08786c188b703f7f9b5cc1f3f9cee142f6852` matches the N11 handoff. `git apply --check` passes against the reviewed base; the patch adds 338 lines and removes 3, all in `app/index.html`. I applied it only in `_review-C` for parsing and suite checks, then reverted it; the worktree is clean at the reviewed head. |
| Scope boundaries and remaining owner work | `plans/project-interior-1119.en.md:53-59` | Project alert/review data wiring, general cross-section hash handling, direct project Settings/Paths entry, the retired `repBtn2` control decision, and native headed Print/Save as PDF acceptance are listed as separate follow-ups. They are not hidden in this candidate diff. |

## Tests and evidence

- `node --check app/report-view.js` and `node --check tools/prepare-project-interior-integration.mjs`: pass.
- With the exact owner patch temporarily applied in the review worktree: `app/lib/index-main-script-parse.test.mjs` and `app/lib/report-compact.test.mjs`: 3/3 pass.
- Whole app suite on Node 24 in the machine slot, with the patch applied: 1572 tests, 1568 pass, 0 fail, 4 skipped, 0 todo. The base control list is empty; 0 net-new failing names. The slot was released.
- The Python/Chromium fixture was not rerun in this iteration. Its assertions and the prior offline recheck were inspected; that recheck records six patch preimages matching the baseline and primary at capture, report navigation/history/save behavior, and frame-only `beforeprint`. Native headed Save as PDF remains owner-present acceptance.
- `git diff --name-status <base> <head>` contains only the five candidate additions: project CSS, report controller, plan, integration generator and fixture. The committed head itself does not contain `app/index.html`; the separately hashed owner patch is the only shared-page integration reviewed.

No blockers found. No live page, provider, account, cycle, or runtime action was performed.

VERDICT: GO at bad5939e79e68ae7fea9d252f6d22fbe61e6fbbe (no blockers)
