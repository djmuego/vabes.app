/**
 * Map internal license states to webmoon-license-bridge states (canon projection).
 * @param {string} state
 * @returns {'active'|'offline-grace'|'read-only'|'unknown'}
 */
export function mapLicenseStateToBridge(state) {
  switch (state) {
    case 'trial':
    case 'full':
      return 'active';
    case 'offline-grace':
      return 'offline-grace';
    case 'expired':
      return 'read-only';
    default:
      return 'unknown';
  }
}