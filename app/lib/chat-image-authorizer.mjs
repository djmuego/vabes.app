import path from 'node:path';
import { destinationKey } from './chat-image-contract.mjs';

/** Bind untrusted request identities to the existing registry, named-chat mirror and server-owned connection selection. */
export function createChatImageAuthorizer({ projects, resolveNamedChat, resolveConnection, subscriptionGate }) {
  if (![resolveNamedChat, resolveConnection, subscriptionGate].every(fn => typeof fn === 'function')) throw new TypeError('Named chat, selected connection and existing subscription gate resolvers are required');
  return async (destination, { operation }) => {
    const registry = typeof projects === 'function' ? projects() : projects;
    const project = Object.hasOwn(registry || {}, destination.project) ? registry[destination.project] : null;
    if (!project || !path.isAbsolute(String(project.folder || ''))) return { allowed: false };
    const named = await resolveNamedChat({ project: destination.project, thread: destination.thread, chatId: destination.chatId });
    if (!named || named.project !== destination.project || named.thread !== destination.thread || named.chatId !== destination.chatId || named.architect !== destination.architect) return { allowed: false };
    if (operation === 'read') return { allowed: true, destination, root: project.folder, dispatchDir: named.dispatchDir, history: named.messages || [] };
    const connection = await resolveConnection(named);
    const current = { project: named.project, thread: named.thread, chatId: named.chatId, architect: named.architect,
      channel: connection?.channel || '', model: connection?.model || '', revision: connection?.revision || '' };
    if (named.active !== true || destinationKey(current) !== destinationKey(destination)) return { allowed: false };
    const gate = await subscriptionGate({ channel: connection.channel, licenseActive: connection.licenseActive,
      reasoning: connection.reasoning, probeResult: connection.probeResult, mcp: { primaryConnector: false }, lang: 'ru' });
    return { allowed: true, destination, root: project.folder, dispatchDir: named.dispatchDir, history: named.messages || [], connection, gate };
  };
}
