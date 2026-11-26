# Cursor start here — Vabes account and licence page

Manual assignment, 2026-11-19. The owner wants a separate Cursor session to start the Vabes account experience. The account route already responds locally, and `app/account/` contains the current page. Continue that surface. WebMoon owns cloud identity, purchases, keys and device management. Vabes owns the local profile and shows a projection of the licence and device state.

Use concise English for agent coordination and technical handoffs. Write shared human-facing documentation and the owner's summary in Russian.

## Next action after review

Split the overview page from the runtime changes. Continue with the isolated overview and its mocked profile/device/licence states. The account overview tests were rerun independently, 7/7 passing. The runtime candidate is held: its local email/password sign-in is still enabled, the licence projection is a stub pending AUD-23B, and it touches the shared monitor. Use the [targeted review](../docs/audit-2026-11-11/reviews/MANUAL-TERMINAL-CABINET-1119.en.md). Report the page-only candidate separately so it can be reviewed without bundling runtime or local password changes.

Follow-up after the owner reported a sign-in error: the live `/account/` page returned HTTP 200 and serves the local email/password form, which submits to `/api/auth/sign-in/email`. There is no WebMoon sign-in action on that page. The isolated overview `1ec33a6` passed 12/12 with synthetic data and does not establish a real owner session. Do not ask the owner for a credential to repair this route. Review the existing [WebMoon device-link and entitlement contract](../docs/audit-2026-11-11/07-cabinet-webmoon-activation.ru.md) and report which pieces are ready or missing. The integration acceptance is a WebMoon-confirmed device and owner role, verified at the Vabes boundary, with no activation-key input for the owner. Keep the isolated page work separate from the account runtime and entitlement owners.

## Open the cabinet from the Vabes interface

The owner requested cabinet access from the main UI. The header profile menu currently opens the local owner-profile section and has no action leading to `/account/`. Add a clear «Кабинет» entry there and open the existing account view inside the Vabes window. Keep the existing owner-profile action and access to its separate settings. Back or close must return to the originating Vabes view, and the direct `/account/` route must remain usable. Use fixture account states to verify signed-out, ordinary and owner rendering from the actual menu entry. Keep the WebMoon device-link and verified role as the authority for sign-in. Prepare a narrowly scoped integration handoff for the owner of the shared `app/index.html` while its claim is active. Verify keyboard navigation and desktop/tablet layout before applying the shared hunk.

Isolated navigation candidate: [33-line dashboard patch](../.tmp/vabes-cabinet-nav-1119/cabinet-nav.patch). It mounts the existing same-origin cabinet in a dialog without changing the selected dashboard view. `git apply --check` passed on the current working file. All six inline scripts parse. The Edge fixture verified opening, same-window embedding, Back, Escape while focused inside the embedded form, focus restoration, and unchanged route and draft at 1440 and 768 pixels. The shared dashboard was not edited. Verify again with the cabinet owner's actual page and fixture states at integration time.

Activation acceptance: a regular user can start key activation from the cabinet. The key is redeemed through the existing WebMoon flow and the resulting entitlement status is shown in the cabinet. A verified owner uses the same cabinet with no activation key prompt. Preserve the unavailable state until WebMoon is connected. The navigation patch does not implement sign-in or entitlement redemption.

## Owner administrator view and licences

The owner requests an administrator view from the first cabinet slice. Include a distinct «Кабинет владельца» variant under the existing account page. For this isolated UI slice, use explicit synthetic owner and ordinary-user fixtures. Show the current device, licence state and a management link to WebMoon when the trusted contract supplies one. Show a clear unavailable state in the absence of the contract. A fixture may demonstrate the expected layout but cannot grant a real role or show a fabricated live licence.

Keep the authorization boundary explicit. The eventual backend must derive local owner permissions from the existing trusted owner identity and licence administration from the authenticated WebMoon role. Signing up, owning a local profile, checking a browser preference, or sending an account name does not grant administration. Ordinary or signed-out users must not receive owner-only controls or data. The renderer consumes a server-provided capability and never makes the final authorization decision. Verify owner, ordinary-user and signed-out states in fixtures. Leave real owner provisioning, licence issuance, revocation and device transfers to the existing WebMoon contract and its authorized operator; there must be no new local password store or automatic privilege escalation. Report which capability fields are missing for the later integration.

Owner clarification: the verified owner account must work without manually entering an activation key. Represent this on the page with a synthetic verified-owner fixture. The production path must derive the owner's access from authenticated WebMoon identity and a trusted entitlement or equivalent verified server capability. Ordinary users keep the WebMoon-managed activation-key workflow. Include coverage for both paths and keep the first slice UI-only.

## Read and claim

Read [BOARD](../BOARD.md), current claims, [account design](../docs/audit-2026-11-11/07-cabinet-webmoon-activation.ru.md), [activation boundaries](owner-profile-activation.en.md), and [the account implementation task](../docs/audit-2026-11-11/prompts/AUD-24-account-licence-page.en.md). Some launch/runtime evidence in those documents is historical. Confirm the current checkout and what `/account/` can already display with a local fixture. A route returning HTTP 200 does not prove sign-in or activation works. Check that entitlement work does not own files you intend to change.

The first claim should be limited to the specific files needed in `app/account/` and a focused page fixture/test. Work in a separate checkout. Coordinate with the terminal and voice sessions through exact claims. `app/index.html`, `app/monitor.mjs`, WebMoon, shared configs, and entitlement/activation internals are outside this first claim. Name missing API fields as a handoff rather than editing a shared server file under this assignment.

## First deliverable

Turn the existing account page into a usable local overview. Show the owner profile, current device, licence status and the next useful action. Use Vabes's existing visual tokens, both themes, Russian and English, and accessible focus and labels. Render only data actually returned by the local contract; test representative data through fixtures. Support loading, unavailable or unconfigured WebMoon, active licence, expired licence, and offline/error states. Preserve current settings and profile data.

If WebMoon linking is unavailable, show an honest unavailable state with the appropriate action disabled. Continue the device-link flow only in a later separately approved scope, using the existing mock and contract. Do not add a second password store, introduce new credential fields, invent a licence token, enable enforcement, charge anything, or connect to a real endpoint. Do not alter a live account, restart Vabes, start or stop cycles, or deploy.

## Acceptance

- `/account/` renders the existing local overview and the new states in a fixture, with no uncaught page errors or CSP violations. Profile and status fields have useful fallback labels. Mock states never masquerade as a live active licence.
- A narrow and a wide layout are usable in light and dark theme. Record screenshots of the local fixture and the focused checks.
- Return exact changed files, candidate revision, what the current contract supports, and what still depends on WebMoon or another claimed task. Independent review comes before any live integration.
