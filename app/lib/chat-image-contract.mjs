import core from '../chat-capture-core.js';
import { IMAGE_LIMITS, imageError } from './chat-image-png.mjs';

export const REQUEST_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export function normalizeDestination(raw) {
  const pinned = core.pinDestination(raw);
  for (const [key, value] of Object.entries(pinned)) {
    if (value.length > 160 || !/^[a-z0-9][a-z0-9._:@-]*$/i.test(value)) throw imageError('bad-destination');
    if (key === 'chatId' && !/^[0-9a-f-]{36}$/i.test(value)) throw imageError('bad-destination');
  }
  return pinned;
}
export const destinationKey = core.destinationKey;
export const chatScopeKey = value => JSON.stringify(['project', 'thread', 'chatId', 'architect'].map(key => value?.[key] || ''));
export function normalizeContext(raw) {
  const context = core.safeContext(raw);
  if (!context.source) context.line = null;
  return context;
}
export function normalizeComment(value) {
  if (value !== undefined && typeof value !== 'string') throw imageError('invalid-comment');
  const text = (value || '').trim();
  if (text.length > IMAGE_LIMITS.comment || /\u0000/.test(text)) throw imageError('comment-too-large', 413);
  return text;
}
export function imageCapability(authorization, destination) {
  const route = authorization?.connection;
  const matches = authorization?.allowed === true && destinationKey(authorization.destination) === destinationKey(destination);
  if (!matches) return { supported: false, error: 'destination-changed' };
  const enabled = authorization.gate?.allowed === true && authorization.gate?.route === 'subscription-cli' && route?.enabled === true;
  const transport = route?.channel === 'codex' && destination.channel === 'codex' && route.model === destination.model &&
    route.billing === 'subscription-cli' && route.authMode === 'chatgpt' && route.provider === 'openai' &&
    route.inputModalities?.includes('image') && route.imageFlag === true && route.ephemeralFlag === true;
  if (!enabled || !transport) return { supported: false, error: 'image-input-unsupported' };
  return { supported: true, transport: 'codex-cli-image', model: destination.model, limits: IMAGE_LIMITS };
}

/** Merge durable image receipts into existing text history without duplicating a message after retry. */
export function mergeImageMessages(messages, images) {
  const rows = new Map((messages || []).map(row => [row.id, row]));
  for (const receipt of images || []) {
    if (receipt.message) rows.set(receipt.message.id, receipt.message);
    if (receipt.assistant) rows.set(receipt.assistant.id, receipt.assistant);
  }
  const timestamp = row => {
    const value = typeof row.at === 'number' ? row.at : Date.parse(row.at);
    return Number.isFinite(value) ? value : 0;
  };
  return [...rows.values()].sort((a, b) => timestamp(a) - timestamp(b) || a.id.localeCompare(b.id));
}
