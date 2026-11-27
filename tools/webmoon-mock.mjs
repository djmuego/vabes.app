#!/usr/bin/env node
/**
 * Offline WebMoon API mock (device link, entitlement refresh). Dev issuer from tools/license-dev-issuer.mjs.
 * Not imported by the product bundle; start explicitly for owner-present walks.
 */
import { execFileSync } from 'node:child_process';
import { createPrivateKey, createPublicKey, randomBytes, verify } from 'node:crypto';
import fs from 'node:fs';
import https from 'node:https';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { thumbprintPublicKey } from '../app/lib/license/device-identity.mjs';
import { buildVabesSigningInput } from '../app/lib/license/webmoon-transport.mjs';
import { signEntitlementCompact } from '../app/lib/license/test-signing.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export function loadIssuerMaterialSync() {
  const outDir = path.join(root, '.tmp', 'license-dev');
  fs.mkdirSync(outDir, { recursive: true });
  const privPath = path.join(outDir, 'private.pem');
  const pubPath = path.join(outDir, 'public.pem');
  const kidPath = path.join(outDir, 'kid.txt');
  if (!fs.existsSync(privPath)) {
    execFileSync(process.execPath, [path.join(root, 'tools', 'license-dev-issuer.mjs'), '--gen-keys'], { cwd: root, stdio: 'ignore' });
  }
  return {
    privateKey: createPrivateKey(fs.readFileSync(privPath, 'utf8')),
    publicKeyPem: fs.readFileSync(pubPath, 'utf8'),
    kid: fs.existsSync(kidPath) ? fs.readFileSync(kidPath, 'utf8').trim() : 'dev-local',
  };
}

function randomUserCode() {
  const alphabet = 'BCDFGHJKLMNPQRSTVWXYZ23456789';
  let raw = '';
  for (let i = 0; i < 8; i += 1) raw += alphabet[randomBytes(1)[0] % alphabet.length];
  return `${raw.slice(0, 4)}-${raw.slice(4)}`;
}

function decodeDevicePublicKey(b64url) {
  if (typeof b64url !== 'string' || !b64url) return null;
  try {
    return createPublicKey({ key: Buffer.from(b64url, 'base64url'), format: 'der', type: 'spki' });
  } catch {
    return null;
  }
}

function jsonResponse(res, status, body) {
  const text = body == null ? '' : JSON.stringify(body);
  res.writeHead(status, { 'content-type': 'application/json', 'content-length': Buffer.byteLength(text) });
  res.end(text);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

/**
 * @param {{ issuerPrivateKey: import('node:crypto').KeyObject, issuerKid: string, issuerPublicKeyPem: string, now?: () => number, scenario?: string }} opts
 */
export function createWebmoonMock(opts) {
  const now = opts.now ?? (() => Math.floor(Date.now() / 1000));
  let scenario = opts.scenario ?? 'default';
  /** @type {Map<string, any>} */
  const links = new Map();
  /** @type {Map<string, any>} */
  const devices = new Map();
  const usedNonces = new Set();
  const usedKeys = new Set();
  let linkSeq = 0;
  let deviceSeq = 0;

  function setScenario(name) {
    scenario = name;
  }

  function mintEntitlement(linkRow, deviceId) {
    const ts = now();
    const pubKey = linkRow.devicePublicKey;
    const payload = {
      iss: 'https://mock.webmoon.test',
      prd: 'vabes',
      eid: `ent_${deviceId}`,
      wid: 'ws_mock',
      uid: linkRow.uid ?? 'usr_mock',
      did: deviceId,
      dfp: linkRow.device?.fingerprint_hash ?? 'sha256:mock',
      dkt: thumbprintPublicKey(pubKey),
      edition: linkRow.edition ?? 'pro',
      basis: linkRow.basis ?? 'trial',
      caps: {
        projects_max: null,
        agents_max: null,
        devices_max: 2,
        archive_days: 30,
        features: ['analytics', 'telegram-local'],
      },
      iat: ts,
      refresh_after: ts + 3 * 86400,
      offline_until: ts + 21 * 86400,
      trial_until: linkRow.basis === 'trial' ? ts + 5 * 86400 : null,
      updates_until: ts + 365 * 86400,
      jti: `jti_${randomBytes(8).toString('hex')}`,
    };
    return signEntitlementCompact(payload, opts.issuerPrivateKey, opts.issuerKid);
  }

  function verifySigned(req, method, pathname, bodyText, publicKey) {
    const ts = Number(req.headers['x-vabes-timestamp']);
    const nonce = String(req.headers['x-vabes-nonce'] || '');
    const sig = String(req.headers['x-vabes-signature'] || '');
    if (!Number.isFinite(ts) || !nonce || !sig || !publicKey) return false;
    if (Math.abs(now() - ts) > 300) return false;
    const nonceKey = `${nonce}`;
    if (usedNonces.has(nonceKey)) return false;
    usedNonces.add(nonceKey);
    const input = buildVabesSigningInput(method, pathname, ts, nonce, bodyText);
    try {
      return verify(null, Buffer.from(input, 'utf8'), publicKey, Buffer.from(sig, 'base64url'));
    } catch {
      return false;
    }
  }

  function approveLink(linkId, extra = {}) {
    const row = links.get(linkId);
    if (!row) return false;
    row.status = 'approved';
    Object.assign(row, extra);
    return true;
  }

  function linkPageHtml(userCode, linkId, status) {
    const safeCode = String(userCode).replace(/[<>&"]/g, '');
    const safeId = String(linkId).replace(/[<>&"]/g, '');
    return `<!doctype html><html lang="ru"><head><meta charset="utf-8"><title>WebMoon mock</title></head><body>
<h1>Подтверждение устройства Vabes (mock)</h1>
<p>Код: <strong>${safeCode}</strong></p>
<p>Статус: ${status}</p>
<form method="post" action="/link/decision"><input type="hidden" name="link_id" value="${safeId}"/>
<button name="decision" value="approve">Подтвердить</button>
<button name="decision" value="deny">Отклонить</button></form></body></html>`;
  }

  async function handle(req, res) {
    const url = new URL(req.url || '/', 'https://mock.webmoon.test');
    const pathname = url.pathname;
    const method = req.method || 'GET';
    const bodyText = method === 'GET' || method === 'HEAD' ? '' : await readBody(req);

    if (pathname === '/_mock/scenario' && method === 'POST') {
      let json = {};
      try { json = bodyText ? JSON.parse(bodyText) : {}; } catch { /* */ }
      if (json.scenario) setScenario(String(json.scenario));
      if (json.approveLinkId) approveLink(String(json.approveLinkId));
      if (json.revokeDeviceId) {
        const d = devices.get(String(json.revokeDeviceId));
        if (d) d.revoked = true;
      }
      return jsonResponse(res, 200, { ok: true, scenario });
    }

    if (pathname === '/api/v1/vabes/signing-keys' && method === 'GET') {
      return jsonResponse(res, 200, {
        keys: [{
          kid: opts.issuerKid,
          alg: 'EdDSA',
          public_key: createPublicKey(opts.issuerPublicKeyPem).export({ format: 'der', type: 'spki' }).toString('base64url'),
          not_before: 0,
          not_after: now() + 86400 * 365,
        }],
      });
    }

    if (pathname === '/link' && method === 'GET') {
      const code = url.searchParams.get('code') || '';
      const link = [...links.values()].find((r) => r.userCode === code);
      if (!link) {
        res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
        res.end('unknown code');
        return;
      }
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      res.end(linkPageHtml(link.userCode, link.linkId, link.status));
      return;
    }

    if (pathname === '/link/decision' && method === 'POST') {
      const params = new URLSearchParams(bodyText);
      const linkId = params.get('link_id');
      const decision = params.get('decision');
      const row = linkId ? links.get(linkId) : null;
      if (!row) {
        res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
        res.end('unknown link');
        return;
      }
      row.status = decision === 'approve' ? 'approved' : 'denied';
      res.writeHead(302, { location: `/link?code=${encodeURIComponent(row.userCode)}` });
      res.end();
      return;
    }

    if (pathname === '/api/v1/vabes/device-links' && method === 'POST') {
      let json;
      try { json = JSON.parse(bodyText); } catch {
        return jsonResponse(res, 400, { error: 'malformed' });
      }
      const device = json?.device;
      const pub = decodeDevicePublicKey(device?.public_key);
      if (!device || !pub) return jsonResponse(res, 422, { error: 'malformed' });
      linkSeq += 1;
      const linkId = `lnk_mock_${linkSeq}`;
      const userCode = randomUserCode();
      const expiresAt = now() + 900;
      const row = {
        linkId,
        userCode,
        device,
        devicePublicKey: pub,
        createdAt: now(),
        expiresAt,
        status: 'pending',
        claimed: false,
      };
      links.set(linkId, row);
      if (scenario === 'expired') row.expiresAt = now() - 1;
      if (scenario === 'auto-approve') row.status = 'approved';
      if (scenario === 'deny') row.status = 'denied';
      if (scenario === 'device-limit') row.forceDeviceLimit = true;
      const verificationUri = `https://mock.webmoon.test/link`;
      return jsonResponse(res, 201, {
        link_id: linkId,
        user_code: userCode,
        verification_uri: verificationUri,
        verification_uri_complete: `${verificationUri}?code=${encodeURIComponent(userCode)}`,
        expires_in: Math.max(0, row.expiresAt - now()),
        interval: 5,
      });
    }

    const claimMatch = pathname.match(/^\/api\/v1\/vabes\/device-links\/([^/]+)\/claim$/);
    if (claimMatch && method === 'POST') {
      const linkId = decodeURIComponent(claimMatch[1]);
      const row = links.get(linkId);
      if (!row) return jsonResponse(res, 404, { error: 'not_found' });
      const signPath = `/api/v1/vabes/device-links/${encodeURIComponent(linkId)}/claim`;
      if (!verifySigned(req, 'POST', signPath, bodyText, row.devicePublicKey)) {
        return jsonResponse(res, 401, { error: 'bad_signature' });
      }
      if (row.expiresAt < now()) return jsonResponse(res, 410, { error: 'expired' });
      if (scenario === 'deny' || row.status === 'denied') return jsonResponse(res, 403, { error: 'denied' });
      if (scenario === 'device-limit' || row.forceDeviceLimit) {
        return jsonResponse(res, 409, { error: 'device_limit', manage_uri: 'https://mock.webmoon.test/cabinet/devices' });
      }
      if (row.status !== 'approved') return jsonResponse(res, 202, { status: 'pending' });
      if (row.claimed) return jsonResponse(res, 403, { error: 'denied' });
      row.claimed = true;
      deviceSeq += 1;
      const deviceId = `dev_mock_${deviceSeq}`;
      const entitlement = mintEntitlement(row, deviceId);
      devices.set(deviceId, { linkId, devicePublicKey: row.devicePublicKey, revoked: false });
      row.deviceId = deviceId;
      return jsonResponse(res, 200, { device_id: deviceId, entitlement, server_time: now() });
    }

    const entMatch = pathname.match(/^\/api\/v1\/vabes\/devices\/([^/]+)\/entitlement$/);
    if (entMatch && method === 'POST') {
      const deviceId = decodeURIComponent(entMatch[1]);
      const dev = devices.get(deviceId);
      if (!dev) return jsonResponse(res, 404, { error: 'not_found' });
      const signPath = `/api/v1/vabes/devices/${encodeURIComponent(deviceId)}/entitlement`;
      if (!verifySigned(req, 'POST', signPath, bodyText, dev.devicePublicKey)) {
        return jsonResponse(res, 401, { error: 'bad_signature' });
      }
      if (scenario === 'revoked' || dev.revoked) return jsonResponse(res, 403, { error: 'revoked' });
      const link = links.get(dev.linkId);
      const entitlement = mintEntitlement(link ?? { devicePublicKey: dev.devicePublicKey }, deviceId);
      return jsonResponse(res, 200, { entitlement, server_time: now() });
    }

    const keyMatch = pathname.match(/^\/api\/v1\/vabes\/devices\/([^/]+)\/keys$/);
    if (keyMatch && method === 'POST') {
      const deviceId = decodeURIComponent(keyMatch[1]);
      const dev = devices.get(deviceId);
      if (!dev) return jsonResponse(res, 404, { error: 'not_found' });
      const signPath = `/api/v1/vabes/devices/${encodeURIComponent(deviceId)}/keys`;
      if (!verifySigned(req, 'POST', signPath, bodyText, dev.devicePublicKey)) {
        return jsonResponse(res, 401, { error: 'bad_signature' });
      }
      let json;
      try { json = JSON.parse(bodyText); } catch {
        return jsonResponse(res, 422, { error: 'key_format' });
      }
      const key = String(json?.key || '');
      if (!/^VABES-/.test(key)) return jsonResponse(res, 422, { error: 'key_format' });
      if (scenario === 'key-used' || usedKeys.has(key)) return jsonResponse(res, 409, { error: 'key_used' });
      usedKeys.add(key);
      const link = links.get(dev.linkId);
      const entitlement = mintEntitlement({ ...(link ?? {}), basis: 'license', edition: 'pro' }, deviceId);
      return jsonResponse(res, 200, { entitlement });
    }

    const delMatch = pathname.match(/^\/api\/v1\/vabes\/devices\/([^/]+)$/);
    if (delMatch && method === 'DELETE') {
      const deviceId = decodeURIComponent(delMatch[1]);
      const dev = devices.get(deviceId);
      if (!dev) return jsonResponse(res, 404, { error: 'not_found' });
      const signPath = `/api/v1/vabes/devices/${encodeURIComponent(deviceId)}`;
      if (!verifySigned(req, 'DELETE', signPath, bodyText, dev.devicePublicKey)) {
        return jsonResponse(res, 401, { error: 'bad_signature' });
      }
      devices.delete(deviceId);
      res.writeHead(204);
      res.end();
      return;
    }

    jsonResponse(res, 404, { error: 'not_found' });
  }

  return { handle, setScenario, approveLink, links, devices, mintEntitlement };
}

export async function startWebmoonMockServer({ port = 18443, host = '127.0.0.1', scenario } = {}) {
  const issuer = loadIssuerMaterialSync();
  const mock = createWebmoonMock({
    issuerPrivateKey: issuer.privateKey,
    issuerKid: issuer.kid,
    issuerPublicKeyPem: issuer.publicKeyPem,
    scenario,
  });
  const tlsDir = path.join(root, '.tmp', 'webmoon-mock-tls');
  fs.mkdirSync(tlsDir, { recursive: true });
  const certPath = path.join(tlsDir, 'cert.pem');
  const keyPath = path.join(tlsDir, 'key.pem');
  if (!fs.existsSync(certPath)) {
    const { execFileSync } = await import('node:child_process');
    try {
      execFileSync('openssl', [
        'req', '-x509', '-newkey', 'rsa:2048', '-keyout', keyPath, '-out', certPath,
        '-days', '825', '-nodes', '-subj', '/CN=mock.webmoon.test',
      ], { stdio: 'ignore' });
    } catch (e) {
      throw new Error('webmoon-mock needs openssl on PATH to create TLS material: ' + (e?.message || e));
    }
  }
  const server = https.createServer({
    key: fs.readFileSync(keyPath),
    cert: fs.readFileSync(certPath),
  }, (req, res) => {
    mock.handle(req, res).catch((err) => {
      if (!res.headersSent) jsonResponse(res, 500, { error: 'internal', message: err?.message });
    });
  });
  await new Promise((resolve) => server.listen(port, host, resolve));
  const addr = server.address();
  const actualPort = addr && typeof addr === 'object' ? addr.port : port;
  const origin = `https://${host}:${actualPort}`;
  return {
    origin,
    server,
    mock,
    async close() {
      await new Promise((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
    },
  };
}

const isMain = process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;
if (isMain) {
  const port = Number(process.env.WEBMOON_MOCK_PORT || '18443');
  const scenario = process.env.WEBMOON_MOCK_SCENARIO || 'default';
  startWebmoonMockServer({ port, scenario })
    .then(({ origin }) => {
      process.stdout.write(`webmoon-mock listening on ${origin} (scenario=${scenario})\n`);
    })
    .catch((err) => {
      process.stderr.write(String(err?.message || err) + '\n');
      process.exit(1);
    });
}