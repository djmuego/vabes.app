const UNKNOWN = Object.freeze({ state: 'unknown', reason: 'webmoon-contract-unavailable', entitlements: [] });
const STATES = new Set(['active', 'offline-grace', 'read-only']);

function verifiedResult(value, accountId) {
  if (!value || value.accountId !== accountId || !STATES.has(value.state)) {
    return { state: 'unknown', reason: 'entitlement-unverified', entitlements: [] };
  }
  return {
    state: value.state,
    edition: typeof value.edition === 'string' ? value.edition : null,
    expiresAt: typeof value.expiresAt === 'string' ? value.expiresAt : null,
    entitlements: Array.isArray(value.entitlements)
      ? value.entitlements.filter(item => typeof item === 'string').slice(0, 20) : [],
  };
}

export function createWebmoonLicenseBridge({ transport, verifyEntitlement } = {}) {
  const available = transport && typeof verifyEntitlement === 'function'
    && ['activate', 'status', 'revoke'].every(method => typeof transport[method] === 'function');
  return {
    configured: Boolean(available),
    async status(accountId) {
      if (!available) return UNKNOWN;
      try {
        return verifiedResult(await verifyEntitlement(await transport.status({ accountId }), { accountId }), accountId);
      } catch { return { state: 'unknown', reason: 'webmoon-unavailable', entitlements: [] }; }
    },
    async activate(accountId, key) {
      if (!available) return UNKNOWN;
      if (typeof key !== 'string' || !/^[A-Za-z0-9-]{8,256}$/.test(key)) {
        return { state: 'unknown', reason: 'invalid-key-format', entitlements: [] };
      }
      try {
        return verifiedResult(await verifyEntitlement(await transport.activate({ accountId, key }), { accountId }), accountId);
      } catch { return { state: 'unknown', reason: 'webmoon-unavailable', entitlements: [] }; }
    },
    async revoke(accountId) {
      if (!available) return UNKNOWN;
      try {
        const result = await transport.revoke({ accountId });
        return result?.revoked === true ? { state: 'unknown', reason: 'revoked', entitlements: [] }
          : { state: 'unknown', reason: 'revocation-unconfirmed', entitlements: [] };
      } catch { return { state: 'unknown', reason: 'webmoon-unavailable', entitlements: [] }; }
    },
  };
}
