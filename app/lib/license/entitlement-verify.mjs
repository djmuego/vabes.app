import { verify as verifySignature } from 'node:crypto';
import { parseEntitlementToken } from './entitlement-token.mjs';

const SKEW_SEC = 10 * 60;

function sec(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return Math.floor(value);
  if (typeof value === 'string' && value) {
    const n = Date.parse(value);
    if (Number.isFinite(n)) return Math.floor(n / 1000);
    const asNum = Number(value);
    if (Number.isFinite(asNum)) return Math.floor(asNum);
  }
  return null;
}

/**
 * @param {string} compact
 * @param {{
 *   publicKeys: Record<string, import('node:crypto').KeyObject>,
 *   deviceFingerprintHash?: string | null,
 *   deviceKeyThumbprint?: string | null,
 *   nowSec?: number,
 * }} options
 */
export function verifyEntitlementToken(compact, options) {
  try {
    const parsed = parseEntitlementToken(compact);
    if (!parsed.ok) return { ok: false, reason: parsed.reason };
    const { header, payload, signingInput, signature } = parsed;
    const key = options?.publicKeys?.[header.kid];
    if (!key) return { ok: false, reason: 'unknown-kid' };
    let sigOk = false;
    try {
      sigOk = verifySignature(null, Buffer.from(signingInput, 'utf8'), key, signature);
    } catch {
      return { ok: false, reason: 'invalid-signature' };
    }
    if (!sigOk) return { ok: false, reason: 'invalid-signature' };
    if (payload.prd !== 'vabes') return { ok: false, reason: 'wrong-product' };
    if (options.deviceFingerprintHash && payload.dfp !== options.deviceFingerprintHash) {
      return { ok: false, reason: 'fingerprint-mismatch' };
    }
    if (options.deviceKeyThumbprint && payload.dkt !== options.deviceKeyThumbprint) {
      return { ok: false, reason: 'device-key-mismatch' };
    }
    const now = Number.isFinite(options.nowSec) ? options.nowSec : Math.floor(Date.now() / 1000);
    const iat = sec(payload.iat);
    if (iat != null && iat > now + SKEW_SEC) return { ok: false, reason: 'issued-in-future' };
    return { ok: true, header, payload, kid: header.kid };
  } catch {
    return { ok: false, reason: 'malformed' };
  }
}

export { SKEW_SEC };