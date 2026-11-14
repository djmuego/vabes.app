# Vabes desktop shell and entitlement follow-ups

Status: recorded design boundaries, 2026-11-10. No packaging, payment, activation or deployment work is authorized by this note.

## Development shell

- Current `widget/DashboardWindow.cs` launches Edge with `--app`; the Chats browser is `app/chats-browser-ui.js` inside the Vabes UI, not a separate browser engine. Test a separate development shell against the existing local core and UI while ongoing project work continues.
- The shell should hide browser chrome, use Vabes branding, retain normal text selection/copy/paste/edit controls, and suppress the browser context menu only on noninteractive application background. Preserve normal menus for editable text, links, files and the embedded browser where appropriate.
- Verify keyboard focus, clipboard, file picking, permission prompts, screen-reader access, terminal input and window recovery. Do not alter the live launcher just to test the shell.

## Release modules remain separate

1. A reproducible installer with clean install/uninstall and rollback.
2. A signed update channel with authenticity checks, version pinning and rollback.
3. WebMoon account/payment/subscription service that issues signed, scoped entitlements under an explicit account/product/device policy.
4. Vabes entitlement verification with defined offline grace, renewal, revocation and expiry behavior. Expiry must preserve user files and safe in-flight work; provider credentials stay separate from product entitlement.

Keep the private signing key on the WebMoon server. The current local `licenseActive` development switch is not commercial enforcement. Review historical W1-6/W1-6-F1 and W1-7 artifacts before writing replacements; `.business/modules/commerce.md` records their limits. Anti-malware and update authenticity are distinct from piracy resistance; do not promise an unextractable EXE. Pricing is deferred to release and unchanged here.

## Next checks

- A disposable development-shell prototype on a separate process and port, with no live monitor restart.
- A concise entitlement state machine and fixture tests before any WebMoon endpoint or billing work.
- Separate owner review for release/distribution choices. This note does not activate license policy or migrate current users.
