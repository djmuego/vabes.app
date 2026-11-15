import crypto from 'node:crypto';
import fs from 'node:fs';
import fsPromises from 'node:fs/promises';
import path from 'node:path';
import { isClaudeChatIdentity } from '../../claude-chat-session.mjs';
import { conversationV2Dir } from '../store.mjs';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * @param {{ dispatchDir: string, conversationId: string, provider: string, binding: object, leadProvider?: string }} input
 */
export async function updateConversationBinding(input) {
  const paths = conversationV2Dir(input.dispatchDir, input.conversationId);
  let meta;
  try {
    meta = JSON.parse(await fsPromises.readFile(paths.metaPath, 'utf8'));
  } catch {
    meta = { id: input.conversationId, bindings: {} };
  }
  if (!meta.bindings || typeof meta.bindings !== 'object') meta.bindings = {};
  const provider = String(input.provider || '').toLowerCase();
  const lead = String(input.leadProvider || provider).toLowerCase();
  if (provider !== lead && input.failover === true) {
    return meta;
  }
  meta.bindings[provider] = { ...input.binding, updatedAt: new Date().toISOString() };
  const tmp = `${paths.metaPath}.tmp`;
  await fsPromises.writeFile(tmp, JSON.stringify(meta, null, 2) + '\n', 'utf8');
  await fsPromises.rename(tmp, paths.metaPath);
  return meta;
}

export async function readConversationBindings(dispatchDir, conversationId) {
  const paths = conversationV2Dir(dispatchDir, conversationId);
  try {
    const meta = JSON.parse(await fsPromises.readFile(paths.metaPath, 'utf8'));
    return meta.bindings || {};
  } catch {
    return {};
  }
}

function legacyClaudeSessionFile(legacyRoot, identity) {
  if (!legacyRoot || !isClaudeChatIdentity(identity)) return null;
  const key = `${identity.project}|${identity.thread}|${identity.chatId}`.toLowerCase();
  const hash = crypto.createHash('sha256').update(key).digest('hex');
  return path.join(path.resolve(String(legacyRoot)), 'claude-chat-sessions', `${hash}.json`);
}

/**
 * Merge legacy claude-chat-sessions file binding when present.
 */
export function legacyClaudeSessionId(legacyRoot, identity) {
  const file = legacyClaudeSessionFile(legacyRoot, identity);
  if (!file) return null;
  try {
    const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (parsed?.v === 1 && UUID.test(String(parsed.sessionId || ''))) {
      return { sessionId: parsed.sessionId };
    }
  } catch { /* missing or corrupt */ }
  return null;
}

/**
 * @param {{ legacyRoot: string, provider: string, binding?: object, identity?: object }} input
 */
export function mergeLegacyClaudeBinding(input) {
  const binding = input.binding || {};
  if (String(input.provider || '').toLowerCase() !== 'claude') return binding;
  if (binding.sessionId) return binding;
  const legacy = legacyClaudeSessionId(input.legacyRoot, input.identity);
  return legacy ? { ...binding, ...legacy } : binding;
}