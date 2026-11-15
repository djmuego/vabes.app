/** Compact JWS entitlement token (EdDSA). See docs/audit-2026-11-11/07-cabinet-webmoon-activation.ru.md */

export const ENTITLEMENT_TOKEN_MAX_BYTES = 8192;

const ALLOWED_HEADER_KEYS = new Set(['alg', 'kid']);

const KNOWN_PAYLOAD_KEYS = [
  'iss', 'prd', 'eid', 'wid', 'uid', 'did', 'dfp', 'dkt',
  'edition', 'basis', 'caps', 'iat', 'refresh_after', 'offline_until',
  'trial_until', 'updates_until', 'jti',
];

function decodeJsonPart(part, label) {
  try {
    const text = Buffer.from(part, 'base64url').toString('utf8');
    const value = JSON.parse(text);
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      return { ok: false, reason: `invalid-${label}` };
    }
    return { ok: true, value, raw: text };
  } catch {
    return { ok: false, reason: `invalid-${label}` };
  }
}

function pickPayloadFields(obj) {
  const out = {};
  for (const key of KNOWN_PAYLOAD_KEYS) {
    if (Object.prototype.hasOwnProperty.call(obj, key)) out[key] = obj[key];
  }
  return out;
}

function headerHasOnlyAllowedKeys(header) {
  return Object.keys(header).every((k) => ALLOWED_HEADER_KEYS.has(k));
}

/**
 * @param {string} compact
 * @returns {{ ok: true, header: object, payload: object, signingInput: string, signature: Buffer } | { ok: false, reason: string }}
 */
export function parseEntitlementToken(compact) {
  if (typeof compact !== 'string') return { ok: false, reason: 'malformed' };
  if (Buffer.byteLength(compact, 'utf8') > ENTITLEMENT_TOKEN_MAX_BYTES) return { ok: false, reason: 'oversize' };
  const parts = compact.split('.');
  if (parts.length !== 3 || parts.some((p) => !p)) return { ok: false, reason: 'malformed' };
  const [hPart, pPart, sPart] = parts;
  const headerDecoded = decodeJsonPart(hPart, 'header');
  if (!headerDecoded.ok) return headerDecoded;
  const payloadDecoded = decodeJsonPart(pPart, 'payload');
  if (!payloadDecoded.ok) return payloadDecoded;
  const header = headerDecoded.value;
  if (!headerHasOnlyAllowedKeys(header)) return { ok: false, reason: 'unknown-header-param' };
  if (header.alg !== 'EdDSA') return { ok: false, reason: 'invalid-alg' };
  if (typeof header.kid !== 'string' || !header.kid) return { ok: false, reason: 'missing-kid' };
  let signature;
  try {
    signature = Buffer.from(sPart, 'base64url');
  } catch {
    return { ok: false, reason: 'invalid-signature' };
  }
  if (!signature.length) return { ok: false, reason: 'invalid-signature' };
  return {
    ok: true,
    header,
    payload: pickPayloadFields(payloadDecoded.value),
    signingInput: `${hPart}.${pPart}`,
    signature,
  };
}

export function encodeJwsPartJson(obj) {
  return Buffer.from(JSON.stringify(obj), 'utf8').toString('base64url');
}