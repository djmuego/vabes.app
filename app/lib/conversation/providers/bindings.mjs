import fs from 'node:fs/promises';
import path from 'node:path';
import { conversationV2Dir } from '../store.mjs';

/**
 * @param {{ dispatchDir: string, conversationId: string, provider: string, binding: object, leadProvider?: string }} input
 */
export async function updateConversationBinding(input) {
  const paths = conversationV2Dir(input.dispatchDir, input.conversationId);
  let meta;
  try {
    meta = JSON.parse(await fs.readFile(paths.metaPath, 'utf8'));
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
  await fs.writeFile(tmp, JSON.stringify(meta, null, 2) + '\n', 'utf8');
  await fs.rename(tmp, paths.metaPath);
  return meta;
}

export async function readConversationBindings(dispatchDir, conversationId) {
  const paths = conversationV2Dir(dispatchDir, conversationId);
  try {
    const meta = JSON.parse(await fs.readFile(paths.metaPath, 'utf8'));
    return meta.bindings || {};
  } catch {
    return {};
  }
}

/**
 * Merge legacy claude-chat-sessions file binding when present.
 */
export function legacyClaudeSessionId(legacyRoot, identity) {
  if (!legacyRoot || !identity?.sessionId) return null;
  return { sessionId: String(identity.sessionId) };
}