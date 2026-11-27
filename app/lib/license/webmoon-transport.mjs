import { createHash, randomBytes } from 'node:crypto';

const DEFAULT_TIMEOUT_MS = 10_000;
const MAX_ATTEMPTS = 3;
const RETRY_BACKOFF_MS = [0, 400, 1200];

function assertHttpsBase(baseUrl) {
  const origin = new URL(baseUrl);
  if (origin.protocol !== 'https:') throw new TypeError('license.webmoonBaseUrl must use HTTPS');
  if (origin.username || origin.password || origin.search || origin.hash) {
    throw new TypeError('webmoon base URL must be an origin');
  }
  return origin.origin.replace(/\/$/, '');
}

export function sha256BodyHex(body) {
  return createHash('sha256').update(body ?? '', 'utf8').digest('hex');
}

export function buildVabesSigningInput(method, path, timestampSec, nonce, body = '') {
  const bodyText = body == null ? '' : (typeof body === 'string' ? body : JSON.stringify(body));
  return `${method}\n${path}\n${timestampSec}\n${nonce}\n${sha256BodyHex(bodyText)}`;
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function parseErrorBody(json) {
  if (json && typeof json.error === 'string') return json.error;
  return 'unknown';
}

function retryableStatus(status, json) {
  if (status === 429 || status === 503) return true;
  const code = parseErrorBody(json);
  return code === 'maintenance' || code === 'rate_limited';
}

export function createWebmoonTransport({
  baseUrl,
  deviceIdentity,
  fetch: fetchImpl = globalThis.fetch,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  now = () => Date.now(),
} = {}) {
  if (!deviceIdentity || typeof deviceIdentity.sign !== 'function') {
    throw new TypeError('deviceIdentity with sign() is required');
  }
  const origin = assertHttpsBase(baseUrl);

  async function request(method, pathname, { body, deviceHeader, sign = true, idempotencyKey } = {}) {
    const path = pathname.startsWith('/') ? pathname : `/${pathname}`;
    const bodyText = body == null ? '' : (typeof body === 'string' ? body : JSON.stringify(body));
    let lastNetworkError = null;

    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
      if (attempt > 0) await sleep(RETRY_BACKOFF_MS[attempt] ?? 1200);
      const headers = { accept: 'application/json' };
      if (bodyText) headers['content-type'] = 'application/json';
      if (idempotencyKey) headers['idempotency-key'] = idempotencyKey;

      if (sign) {
        const timestampSec = Math.floor(now() / 1000);
        const nonce = randomBytes(16).toString('base64url');
        const signingInput = buildVabesSigningInput(method, path, timestampSec, nonce, bodyText);
        const signed = await deviceIdentity.sign(signingInput);
        if (!signed.ok) return { ok: false, code: signed.reason || 'identity-unavailable' };
        headers['x-vabes-device'] = deviceHeader;
        headers['x-vabes-timestamp'] = String(timestampSec);
        headers['x-vabes-nonce'] = nonce;
        headers['x-vabes-signature'] = signed.signature;
      }

      let response;
      try {
        response = await fetchImpl(origin + path, {
          method,
          headers,
          body: bodyText || undefined,
          signal: AbortSignal.timeout(timeoutMs),
        });
      } catch (error) {
        lastNetworkError = error;
        if (attempt + 1 < MAX_ATTEMPTS) continue;
        return { ok: false, code: 'network', message: error?.message || 'fetch failed' };
      }

      let json = null;
      const text = await response.text();
      if (text) {
        try { json = JSON.parse(text); } catch { json = null; }
      }

      if (!response.ok && retryableStatus(response.status, json) && attempt + 1 < MAX_ATTEMPTS) {
        const wait = Number(json?.retry_after);
        if (Number.isFinite(wait) && wait > 0) await sleep(Math.min(wait * 1000, 5000));
        continue;
      }

      return { ok: true, status: response.status, json, raw: text };
    }
    return { ok: false, code: 'network', message: lastNetworkError?.message || 'fetch failed' };
  }

  async function startLink({ device } = {}) {
    if (!device || typeof device !== 'object') return { ok: false, code: 'invalid-device' };
    const res = await request('POST', '/api/v1/vabes/device-links', { body: { device }, sign: false });
    if (!res.ok) return res;
    if (res.status !== 201) return { ok: false, code: parseErrorBody(res.json), status: res.status };
    const { link_id: linkId, user_code: userCode, verification_uri: verificationUri,
      verification_uri_complete: verificationUriComplete, expires_in: expiresIn, interval } = res.json ?? {};
    if (!linkId || !userCode) return { ok: false, code: 'malformed' };
    return {
      ok: true,
      linkId,
      userCode,
      verificationUri,
      verificationUriComplete,
      expiresIn,
      interval,
    };
  }

  async function claimLink({ linkId }) {
    if (typeof linkId !== 'string' || !linkId) return { ok: false, code: 'invalid-link' };
    const res = await request('POST', `/api/v1/vabes/device-links/${encodeURIComponent(linkId)}/claim`, {
      body: {},
      deviceHeader: linkId,
    });
    if (!res.ok) return res;
    if (res.status === 202) return { ok: true, status: 'pending' };
    if (res.status === 200) {
      const { device_id: deviceId, entitlement, server_time: serverTime } = res.json ?? {};
      if (!deviceId || typeof entitlement !== 'string') return { ok: false, code: 'malformed' };
      return { ok: true, status: 'approved', deviceId, entitlement, serverTime };
    }
    if (res.status === 403) return { ok: false, code: parseErrorBody(res.json) || 'denied' };
    if (res.status === 410) return { ok: false, code: 'expired' };
    if (res.status === 409) {
      return {
        ok: false,
        code: parseErrorBody(res.json) || 'device_limit',
        manageUri: res.json?.manage_uri,
      };
    }
    if (res.status === 404) return { ok: false, code: 'not_found' };
    return { ok: false, code: parseErrorBody(res.json), status: res.status };
  }

  async function refresh({ deviceId }) {
    if (typeof deviceId !== 'string' || !deviceId) return { ok: false, code: 'invalid-device-id' };
    const res = await request('POST', `/api/v1/vabes/devices/${encodeURIComponent(deviceId)}/entitlement`, {
      body: {},
      deviceHeader: deviceId,
    });
    if (!res.ok) return res;
    if (res.status === 200) {
      const { entitlement, server_time: serverTime } = res.json ?? {};
      if (typeof entitlement !== 'string') return { ok: false, code: 'malformed' };
      return { ok: true, entitlement, serverTime };
    }
    if (res.status === 403) return { ok: false, code: parseErrorBody(res.json) || 'no_entitlement' };
    return { ok: false, code: parseErrorBody(res.json), status: res.status };
  }

  async function activateKey({ deviceId, key, idempotencyKey }) {
    if (typeof deviceId !== 'string' || !deviceId) return { ok: false, code: 'invalid-device-id' };
    if (typeof key !== 'string' || !key) return { ok: false, code: 'key_format' };
    const res = await request('POST', `/api/v1/vabes/devices/${encodeURIComponent(deviceId)}/keys`, {
      body: { key },
      deviceHeader: deviceId,
      idempotencyKey,
    });
    if (!res.ok) return res;
    if (res.status === 200) {
      const { entitlement } = res.json ?? {};
      if (typeof entitlement !== 'string') return { ok: false, code: 'malformed' };
      return { ok: true, entitlement };
    }
    if (res.status === 404) return { ok: false, code: 'key_unknown' };
    if (res.status === 409) return { ok: false, code: parseErrorBody(res.json) || 'key_used' };
    if (res.status === 422) return { ok: false, code: 'key_format' };
    if (res.status === 429) return { ok: false, code: 'rate_limited' };
    return { ok: false, code: parseErrorBody(res.json), status: res.status };
  }

  async function unlinkDevice({ deviceId }) {
    if (typeof deviceId !== 'string' || !deviceId) return { ok: false, code: 'invalid-device-id' };
    const res = await request('DELETE', `/api/v1/vabes/devices/${encodeURIComponent(deviceId)}`, {
      deviceHeader: deviceId,
    });
    if (!res.ok) return res;
    if (res.status === 204) return { ok: true, unlinked: true };
    return { ok: false, code: parseErrorBody(res.json), status: res.status };
  }

  return { startLink, claimLink, refresh, activateKey, unlinkDevice, origin };
}