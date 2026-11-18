import { sign as signBytes } from 'node:crypto';
import { encodeJwsPartJson } from './entitlement-token.mjs';

/**
 * Sign a compact JWS for tests and license-dev-issuer.mjs.
 * @param {object} payload
 * @param {import('node:crypto').KeyObject} privateKey
 * @param {string} kid
 */
export function signEntitlementCompact(payload, privateKey, kid = 'dev-local') {
  const header = { alg: 'EdDSA', kid };
  const h = encodeJwsPartJson(header);
  const p = encodeJwsPartJson(payload);
  const signingInput = `${h}.${p}`;
  const sig = signBytes(null, Buffer.from(signingInput, 'utf8'), privateKey).toString('base64url');
  return `${signingInput}.${sig}`;
}