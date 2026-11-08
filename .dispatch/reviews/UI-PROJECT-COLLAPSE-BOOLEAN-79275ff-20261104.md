# UI-PROJECT-COLLAPSE-BOOLEAN review ? 2026-11-04T06:52:19+07:00

- Candidate: `cursor/UI-PROJECT-COLLAPSE-BOOLEAN`
- Verified HEAD: `79275ffea866796e55f8a6c678609e47337bfb21`
- Verdict: **SCOPED GO for source behavior at this SHA**.
- Basis: parent `c54eff7` accepts both boolean and object state in the pure handlers, mirrored in `app/project-strip-ui.js` and the embedded strip block of `app/index.html`. Current page caller supplies a bare boolean, so the prior object-only destructuring could leave the section stuck collapsed. The candidate adds a deterministic collapse-then-expand helper check and an embed parity assertion.
- Limits: READY-reported focused/full test counts were not rerun. The embed assertion is source-pattern based; it does not execute the embedded click handler through a DOM. No runtime/server/restart/deploy check was performed. Owner reported a live click issue; acceptance still requires click verification on the live board during the authorized owner window after integration.
- Next bounded task: K may proceed to the next independent manifest item after checking exact file claims. In the owner window, integrate the narrow boolean fix with PRIMARY-DRIFT checks and verify collapse then expand by click. Preserve the Pult/sidebar patches. Runtime remains unverified until then.
