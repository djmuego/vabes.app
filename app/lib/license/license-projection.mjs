/**
 * Renderer-safe projection (scope item 10 — no token, secrets, or raw fingerprint).
 * @param {ReturnType<import('./license-state.mjs').reduceLicenseState>} license
 * @param {{ deviceLabel?: string | null }} [extra]
 */
export function projectLicenseView(license, extra = {}) {
  const out = {
    state: license.state,
    mode: license.mode,
    edition: license.edition ?? null,
    updatesUntil: license.updatesUntil != null ? new Date(license.updatesUntil * 1000).toISOString() : null,
    offlineUntil: license.offlineUntil != null ? new Date(license.offlineUntil * 1000).toISOString() : null,
    nextRefreshAt: license.nextRefreshAt != null ? new Date(license.nextRefreshAt * 1000).toISOString() : null,
    reason: license.reason ?? null,
  };
  if (extra.deviceLabel) out.devices = { current: { label: extra.deviceLabel } };
  return out;
}