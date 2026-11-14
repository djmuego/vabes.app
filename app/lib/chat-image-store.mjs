import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import { REQUEST_ID, destinationKey, chatScopeKey, normalizeDestination, normalizeContext, normalizeComment, imageCapability } from './chat-image-contract.mjs';
import { imageError, validateImage } from './chat-image-png.mjs';

export const IMAGE_RETENTION = Object.freeze({ maxAgeMs: 30 * 86400000, maxImagesPerChat: 200 });
const digest = value => createHash('sha256').update(value).digest('hex');
const contained = (base, target) => { const rel = path.relative(base, target); return rel && !rel.startsWith('..') && !path.isAbsolute(rel); };

async function directory(authorization) {
  if (!path.isAbsolute(String(authorization.root || ''))) throw imageError('workspace-unavailable', 404);
  const root = await fs.realpath(authorization.root);
  // Store only beneath the registered project; never accept an arbitrary image path from the request.
  const dispatch = path.resolve(authorization.dispatchDir || path.join(root, '.dispatch'));
  if (!contained(root, dispatch)) throw imageError('invalid-storage-scope', 403);
  const target = path.join(dispatch, 'chats', 'image-requests');
  let current = root;
  for (const part of path.relative(root, target).split(path.sep)) {
    current = path.join(current, part);
    await fs.mkdir(current).catch(error => { if (error.code !== 'EEXIST') throw error; });
    const stat = await fs.lstat(current);
    if (!stat.isDirectory() || stat.isSymbolicLink()) throw imageError('invalid-storage-scope', 403);
  }
  return target;
}
async function safeRequestDir(base, id) {
  if (!REQUEST_ID.test(id)) throw imageError('bad-request-id');
  const dir = path.join(base, id.toLowerCase());
  const stat = await fs.lstat(dir);
  if (!stat.isDirectory() || stat.isSymbolicLink()) throw imageError('invalid-storage-scope', 403);
  return dir;
}
async function readRecord(dir) {
  const file = path.join(dir, 'record.json');
  const stat = await fs.lstat(file);
  if (!stat.isFile() || stat.isSymbolicLink() || stat.size > 160000) throw imageError('invalid-receipt');
  return JSON.parse(await fs.readFile(file, 'utf8'));
}
async function saveRecord(dir, record) {
  const temporary = path.join(dir, randomUUID() + '.tmp');
  await fs.writeFile(temporary, JSON.stringify(record), { flag: 'wx', mode: 0o600 });
  try { await fs.rename(temporary, path.join(dir, 'record.json')); }
  finally { await fs.unlink(temporary).catch(() => {}); }
}
function receipt(record) {
  return { ok: record.state === 'delivered', requestId: record.id, state: record.state, destination: record.destination,
    error: record.error, message: record.message ? { ...record.message, deliveryState: record.state } : undefined, assistant: record.assistant };
}
function statusOf(record) { return record.state === 'delivered' ? 200 : ['pending', 'unknown'].includes(record.state) ? 202 : 409; }

/** Exclusive disk reservation provides at-most-once dispatch across instances/restarts. Unknown outcomes are never resent. */
export function createChatImageService({ authorizeDestination, executor, now = () => Date.now(), maskText } = {}) {
  if (typeof maskText !== 'function') throw new TypeError('Use the existing chat secret masker');
  async function authorize(raw, operation) {
    const destination = normalizeDestination(raw);
    if (typeof authorizeDestination !== 'function') throw imageError('image-integration-unavailable', 503);
    const authorization = await authorizeDestination(destination, { operation });
    if (authorization?.allowed !== true || destinationKey(authorization.destination) !== destinationKey(destination)) throw imageError('destination-changed', 409);
    return { destination, authorization };
  }
  async function capability(raw) {
    const { destination, authorization } = await authorize(raw, 'capability');
    const capability = imageCapability(authorization, destination);
    return { ...capability, destination };
  }
  async function get(raw, id) {
    const { destination, authorization } = await authorize(raw, 'read');
    const base = await directory(authorization);
    let record;
    try { record = await readRecord(await safeRequestDir(base, id)); }
    catch (error) {
      if (error.code === 'ENOENT') {
        // An exclusive directory without a receipt may be an interrupted dispatch. Never reinterpret it as safe to resend.
        try { await safeRequestDir(base, id); return { status: 202, body: { ok: false, requestId: id, state: 'unknown', error: 'delivery-unknown' } }; }
        catch (missing) { if (missing.code === 'ENOENT') return { status: 404, body: { ok: false, error: 'request-not-found' } }; throw missing; }
      }
      throw error;
    }
    if (chatScopeKey(record.destination) !== chatScopeKey(destination)) throw imageError('request-scope-mismatch', 403);
    return { status: statusOf(record), body: receipt(record) };
  }
  async function send(body) {
    if (!REQUEST_ID.test(String(body?.requestId || ''))) throw imageError('bad-request-id');
    const { destination, authorization } = await authorize(body.destination, 'send');
    const id = body.requestId.toLowerCase(), comment = normalizeComment(body.comment);
    const context = normalizeContext(body.context), image = validateImage(body.image);
    for (const key of Object.keys(context)) if (typeof context[key] === 'string') context[key] = maskText(context[key]);
    const fingerprint = digest(JSON.stringify({ destination, comment, context, image: image.sha256 }));
    const base = await directory(authorization), dir = path.join(base, id);
    try {
      const existing = await readRecord(await safeRequestDir(base, id));
      if (existing.fingerprint !== fingerprint) throw imageError('request-conflict', 409);
      return { status: statusOf(existing), body: receipt(existing) };
    } catch (error) { if (error.code !== 'ENOENT') throw error; }
    if (!imageCapability(authorization, destination).supported || typeof executor !== 'function') throw imageError('image-input-unsupported', 422);
    try { await fs.mkdir(dir); }
    catch (error) {
      if (error.code === 'EEXIST') {
        try { if ((await readRecord(await safeRequestDir(base, id))).fingerprint !== fingerprint) throw imageError('request-conflict', 409); }
        catch (readError) { if (readError.code !== 'ENOENT') throw readError; }
        return get(destination, id);
      }
      throw error;
    }
    const createdAt = new Date(now()).toISOString();
    const record = { id, fingerprint, destination, createdAt, state: 'pending',
      message: { id: 'image-' + id, role: 'user', authorId: 'owner', kind: 'image', text: maskText(comment), at: createdAt,
        project: destination.project, thread: destination.thread, chatId: destination.chatId, architect: destination.architect,
        context, attachment: { id, mime: image.mime, width: image.width, height: image.height, sha256: image.sha256, bytes: image.bytes.length, expired: false } } };
    await saveRecord(dir, record);
    const imagePath = path.join(dir, 'image.png');
    let run;
    try {
      await fs.writeFile(imagePath, image.bytes, { flag: 'wx', mode: 0o600 });
      // Revalidate immediately before dispatch; selection or authorization can change during file validation/storage.
      const latest = await authorize(destination, 'dispatch');
      if (!imageCapability(latest.authorization, destination).supported) throw imageError('image-input-unsupported', 422);
      run = await executor({ requestId: id, destination, authorization: latest.authorization, imagePath, comment: maskText(comment), context,
        history: latest.authorization.history || [] });
    } catch (error) {
      run = { ok: false, error: error.code === 'destination-changed' || error.code === 'image-input-unsupported' ? error.code : 'delivery-unknown' };
    }
    if (run?.ok === true && typeof run.reply === 'string' && run.reply.trim()) {
      record.state = 'delivered';
      record.assistant = { id: 'image-reply-' + id, role: 'assistant', kind: 'text', authorId: destination.architect,
        text: maskText(run.reply).slice(0, 24000), at: new Date(now()).toISOString(), project: destination.project, thread: destination.thread, chatId: destination.chatId };
    } else {
      record.state = run?.definitelyNotStarted || ['destination-changed', 'image-input-unsupported'].includes(run?.error) ? 'rejected' : 'unknown';
      record.error = ['image-input-unsupported', 'destination-changed', 'executor-unavailable'].includes(run?.error) ? run.error : 'delivery-unknown';
    }
    await saveRecord(dir, record);
    await cleanup(authorization, destination).catch(() => {});
    return { status: statusOf(record), body: receipt(record) };
  }
  async function content(raw, id) {
    const { destination, authorization } = await authorize(raw, 'read');
    const base = await directory(authorization), dir = await safeRequestDir(base, id), record = await readRecord(dir);
    if (chatScopeKey(record.destination) !== chatScopeKey(destination)) throw imageError('request-scope-mismatch', 403);
    if (record.message?.attachment?.expired || now() - Date.parse(record.createdAt) > IMAGE_RETENTION.maxAgeMs) throw imageError('image-expired', 410);
    const file = path.join(dir, 'image.png'), stat = await fs.lstat(file);
    if (!stat.isFile() || stat.isSymbolicLink() || stat.size !== record.message.attachment.bytes) throw imageError('invalid-image');
    return fs.readFile(file);
  }
  async function list(raw) {
    const { destination, authorization } = await authorize(raw, 'read');
    await cleanup(authorization, destination);
    const rows = await records(await directory(authorization));
    return rows.filter(row => chatScopeKey(row.destination) === chatScopeKey(destination)).sort((a, b) => a.createdAt.localeCompare(b.createdAt)).slice(-200).map(receipt);
  }
  async function records(base) {
    const rows = [];
    for (const entry of await fs.readdir(base, { withFileTypes: true })) {
      if (!REQUEST_ID.test(entry.name) || !entry.isDirectory() || entry.isSymbolicLink()) continue;
      try { rows.push(await readRecord(path.join(base, entry.name))); } catch {}
    }
    return rows;
  }
  async function cleanup(authorization, destination) {
    const base = await directory(authorization);
    const rows = (await records(base)).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const counts = new Map();
    for (const row of rows) {
      const key = chatScopeKey(row.destination), index = counts.get(key) || 0; counts.set(key, index + 1);
      if (row.state === 'pending' && now() - Date.parse(row.createdAt) < 300000) continue;
      if (index < IMAGE_RETENTION.maxImagesPerChat && now() - Date.parse(row.createdAt) <= IMAGE_RETENTION.maxAgeMs) continue;
      const dir = await safeRequestDir(base, row.id);
      await fs.unlink(path.join(dir, 'image.png')).catch(error => { if (error.code !== 'ENOENT') throw error; });
      row.message.attachment.expired = true;
      if (row.state === 'pending') { row.state = 'unknown'; row.error = 'delivery-unknown'; }
      await saveRecord(dir, row);
    }
  }
  // Call only from the existing server maintenance lifecycle with registry-owned paths, never from request data.
  return { capability, send, get, content, list, sweepProject: authorization => cleanup(authorization) };
}
