import { createHash } from 'node:crypto';

const monitor = 'http://127.0.0.1:7090';
export const runtimeAssets = [
  '/voice-cpu-pilot/message-playback.mjs',
  '/voice-cpu-pilot/client.mjs',
  '/brand/agents/chat-sounds-1119/mic-ready-soft.wav',
  '/brand/agents/chat-sounds-1119/message-sent-soft.wav',
  '/brand/agents/chat-sounds-1119/notification-soft.wav',
];

const javascript = new Set(['text/javascript', 'application/javascript', 'application/ecmascript', 'text/ecmascript']);
const wave = new Set(['audio/wav', 'audio/x-wav', 'audio/wave']);

async function checkAsset(url, assets, fetchImpl) {
  const rows = assets.filter(entry => entry?.url === url);
  if (rows.length !== 1 || !/^[a-f0-9]{64}$/.test(rows[0]?.sha256 ?? '') ||
      !Number.isSafeInteger(rows[0].bytes) || rows[0].bytes < 1) {
    return { url, state: 'invalid-manifest' };
  }
  const expected = rows[0];
  try {
    const response = await fetchImpl(monitor + url, { redirect: 'error', signal: AbortSignal.timeout(5000) });
    const http = response.status;
    if (http !== 200) return { url, state: 'http-error', http };
    const mime = (response.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase();
    if (!(url.endsWith('.mjs') ? javascript : wave).has(mime)) {
      return { url, state: 'mime-mismatch', http, mime };
    }
    const body = Buffer.from(await response.arrayBuffer());
    const valid = body.length === expected.bytes &&
      createHash('sha256').update(body).digest('hex') === expected.sha256;
    return { url, state: valid ? 'match' : 'bytes-mismatch', http, mime };
  } catch {
    return { url, state: 'request-unavailable' };
  }
}

/** Read only the five fixed loopback assets referenced by the accepted candidate. */
export async function inspectReleaseAssetRoutes(manifest, { fetchImpl = fetch } = {}) {
  const assets = Array.isArray(manifest?.assets) ? manifest.assets : [];
  const results = await Promise.all(runtimeAssets.map(url => checkAsset(url, assets, fetchImpl)));
  return { state: results.every(result => result.state === 'match') ? 'ready' : 'blocked', results };
}
