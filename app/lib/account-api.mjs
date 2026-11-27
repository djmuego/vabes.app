import { projectFarmAudience, AVATAR_MAX_BYTES } from './account-profile.mjs';
import { createWebmoonLicenseBridge } from './webmoon-license-bridge.mjs';
import { capabilitiesForUser } from './account-owner-config.mjs';

const JSON_HEADERS = { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' };

function json(value, status = 200) {
  return Response.json(value, { status, headers: JSON_HEADERS });
}

async function readLimited(request, maxBytes) {
  const reader = request.body?.getReader();
  if (!reader) return new Uint8Array();
  const chunks = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) throw new RangeError('request too large');
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const data = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { data.set(chunk, offset); offset += chunk.byteLength; }
  return data;
}

async function readJson(request, maxBytes = 16 * 1024) {
  if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json')) throw new TypeError('content type');
  const data = await readLimited(request, maxBytes);
  const value = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(data));
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new TypeError('json object');
  return value;
}

export function licenseViewForClient(license) {
  if (typeof license?.localEntitlement === 'function') return license.localEntitlement();
  return { state: 'unknown', mode: 'restricted', edition: null, reason: 'webmoon-contract-unavailable' };
}

export function createAccountApi({
  auth, profiles, baseURL, mailReady = false, license = createWebmoonLicenseBridge(),
  accountDataDir = null, localPassword = false, webmoonActions = null,
}) {
  const origin = new URL(baseURL).origin;
  const features = Object.freeze({
    localPassword: localPassword === true,
    emailVerification: mailReady && localPassword === true,
    passwordRecovery: mailReady && localPassword === true,
    licenseActivation: license.configured,
  });
  return async function handle(request) {
    const url = new URL(request.url);
    if (url.origin !== origin || !url.pathname.startsWith('/api/account/')) return json({ error: 'not-found' }, 404);
    if (!['GET', 'PATCH', 'POST', 'DELETE'].includes(request.method)) return json({ error: 'method-not-allowed' }, 405);
    if (request.method !== 'GET' && request.headers.get('origin') !== origin) return json({ error: 'origin-required' }, 403);

    const session = await auth.api.getSession({ headers: request.headers });
    const localProfileMode = !session?.user && features.localPassword === false;
    const localProfileId = localProfileMode && typeof profiles.resolveActiveUserId === 'function'
      ? profiles.resolveActiveUserId() : null;

    async function handleLocalProfileRoutes() {
      if (url.pathname === '/api/account/me' && request.method === 'GET') {
        const profile = localProfileId ? profiles.get(localProfileId) : null;
        return json({
          mode: 'local',
          authenticated: false,
          profile,
          features,
          ...(profile ? { audience: projectFarmAudience(profile, { authenticated: false }) } : {}),
          license: licenseViewForClient(license),
          licenseConfigured: license.configured,
        });
      }
      if (!localProfileId) return null;
      if (url.pathname === '/api/account/profile') {
        if (request.method === 'GET') return json({ profile: profiles.get(localProfileId) });
        if (request.method === 'PATCH') {
          const profile = profiles.patch(localProfileId, await readJson(request));
          return json({ profile, audience: projectFarmAudience(profile, { authenticated: false }) });
        }
      }
      if (url.pathname === '/api/account/avatar') {
        if (request.method === 'GET') {
          const avatar = profiles.getAvatar(localProfileId);
          return avatar ? new Response(avatar.bytes, { headers: { ...JSON_HEADERS, 'content-type': avatar.mime } }) : json({ error: 'avatar-not-found' }, 404);
        }
        if (request.method === 'DELETE') return json(profiles.removeAvatar(localProfileId));
        if (request.method === 'POST') {
          if (!request.headers.get('content-type')?.toLowerCase().startsWith('multipart/form-data;')) return json({ error: 'multipart-required' }, 415);
          const data = await readLimited(request, AVATAR_MAX_BYTES + 128 * 1024);
          const parsed = new Request(request.url, { method: 'POST', headers: request.headers, body: data });
          const file = (await parsed.formData()).get('avatar');
          if (!(file instanceof File)) return json({ error: 'avatar-required' }, 400);
          return json(profiles.setAvatar(localProfileId, new Uint8Array(await file.arrayBuffer()), file.type));
        }
      }
      return null;
    }

    async function handleWebmoonRoutes() {
      if (!url.pathname.startsWith('/api/account/webmoon/')) return null;
      if (!webmoonActions || !license.configured) {
        return json({ error: 'webmoon-contract-unavailable', license: licenseViewForClient(license) }, 503);
      }
      if (url.pathname === '/api/account/webmoon/link/start' && request.method === 'POST') {
        const result = await webmoonActions.startLink();
        return json(result, result.ok ? 200 : 502);
      }
      if (url.pathname === '/api/account/webmoon/link/claim' && request.method === 'POST') {
        const { linkId } = await readJson(request, 4096);
        const result = await webmoonActions.claimLink(linkId);
        if (result.status === 'approved' && result.uid && typeof profiles.linkWebmoonUid === 'function') {
          profiles.linkWebmoonUid(result.uid);
        }
        const view = licenseViewForClient(license);
        if (result.status === 'approved') return json({ ok: true, status: 'approved', license: view });
        if (result.status === 'pending') return json({ ...result, license: view });
        return json({ ...result, license: view }, 409);
      }
      if (url.pathname === '/api/account/webmoon/refresh' && request.method === 'POST') {
        const result = await webmoonActions.refreshRights();
        const view = licenseViewForClient(license);
        return json({ ...result, license: view }, result.ok ? 200 : 502);
      }
      if (url.pathname === '/api/account/webmoon/unlink' && request.method === 'POST') {
        const result = await webmoonActions.unlinkDevice();
        const view = licenseViewForClient(license);
        return json({ ...result, license: view }, result.ok ? 200 : 502);
      }
      return json({ error: 'not-found' }, 404);
    }

    if (!session?.user) {
      if (url.pathname === '/api/account/me' && request.method === 'GET') {
        try { return await handleLocalProfileRoutes(); }
        catch (error) {
          if (error instanceof RangeError) return json({ error: 'invalid-size-or-value' }, 400);
          if (error instanceof TypeError || error instanceof SyntaxError) return json({ error: 'invalid-request' }, 400);
          throw error;
        }
      }
      try {
        const local = await handleLocalProfileRoutes();
        if (local) return local;
        const webmoon = await handleWebmoonRoutes();
        if (webmoon) return webmoon;
      } catch (error) {
        if (error instanceof RangeError) return json({ error: 'invalid-size-or-value' }, 400);
        if (error instanceof TypeError || error instanceof SyntaxError) return json({ error: 'invalid-request' }, 400);
        throw error;
      }
      return json({ error: 'sign-in-required' }, 401);
    }
    const id = session.user.id;
    try {
      if (url.pathname === '/api/account/me' && request.method === 'GET') {
        const profile = profiles.get(id);
        const capabilities = typeof accountDataDir === 'string' && accountDataDir
          ? capabilitiesForUser(accountDataDir, session.user.email, { licenseConfigured: license.configured })
          : undefined;
        return json({
          mode: 'account', authenticated: true, user: {
            id, name: session.user.name, email: session.user.email, emailVerified: Boolean(session.user.emailVerified),
          }, profile, features, audience: projectFarmAudience(profile, { authenticated: true }),
          license: licenseViewForClient(license),
          licenseConfigured: license.configured,
          ...(capabilities ? { capabilities } : {}),
        });
      }
      if (url.pathname === '/api/account/profile') {
        if (request.method === 'GET') return json({ profile: profiles.get(id) });
        if (request.method === 'PATCH') {
          const profile = profiles.patch(id, await readJson(request));
          return json({ profile, audience: projectFarmAudience(profile, { authenticated: true }) });
        }
      }
      if (url.pathname === '/api/account/avatar') {
        if (request.method === 'GET') {
          const avatar = profiles.getAvatar(id);
          return avatar ? new Response(avatar.bytes, { headers: { ...JSON_HEADERS, 'content-type': avatar.mime } }) : json({ error: 'avatar-not-found' }, 404);
        }
        if (request.method === 'DELETE') return json(profiles.removeAvatar(id));
        if (request.method === 'POST') {
          if (!request.headers.get('content-type')?.toLowerCase().startsWith('multipart/form-data;')) return json({ error: 'multipart-required' }, 415);
          const data = await readLimited(request, AVATAR_MAX_BYTES + 128 * 1024);
          const parsed = new Request(request.url, { method: 'POST', headers: request.headers, body: data });
          const file = (await parsed.formData()).get('avatar');
          if (!(file instanceof File)) return json({ error: 'avatar-required' }, 400);
          return json(profiles.setAvatar(id, new Uint8Array(await file.arrayBuffer()), file.type));
        }
      }
      if (url.pathname === '/api/account/license') {
        if (request.method === 'GET') return json({ license: licenseViewForClient(license), licenseConfigured: license.configured });
        if (!license.configured) return json({ error: 'webmoon-contract-unavailable', license: licenseViewForClient(license) }, 503);
        if (request.method === 'DELETE') return json({ license: await license.revoke(id) });
        if (request.method === 'POST') {
          const { key } = await readJson(request, 1024);
          return json({ license: await license.activate(id, key) });
        }
      }
      const webmoon = await handleWebmoonRoutes();
      if (webmoon) return webmoon;
      return json({ error: 'not-found' }, 404);
    } catch (error) {
      if (error instanceof RangeError) return json({ error: 'invalid-size-or-value' }, 400);
      if (error instanceof TypeError || error instanceof SyntaxError) return json({ error: 'invalid-request' }, 400);
      throw error;
    }
  };
}
