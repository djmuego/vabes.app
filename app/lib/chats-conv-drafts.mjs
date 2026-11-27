/**
 * Draft keys stay in localStorage; conversation history does not when service v2 is on (AUD-08 scope 7).
 */

export const PLANNING_DRAFT_PREFIX = 'vabes.planning.draft.';
export const PLANNING_MESSAGES_PREFIX = 'vabes.planning.messages.';

export function planningDraftStorageKey(projectKey, threadId) {
  return `${PLANNING_DRAFT_PREFIX}${String(projectKey || '')}.${String(threadId || '')}`;
}

export function isHistoryLocalStorageKey(key) {
  return String(key || '').startsWith(PLANNING_MESSAGES_PREFIX);
}

/** Returns keys that may be written while v2 is on (drafts and UI prefs only). */
export function allowedV2ClientStorageKeys(scope) {
  const s = String(scope || '');
  return [planningDraftStorageKey(s, 'architect'), `vabes.chats.active.v1.${s}`, `vabes.chats.reading.size`];
}