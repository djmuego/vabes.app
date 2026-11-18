import { errorEvent, finalEvent, statusEvent } from './events.mjs';

export const CODEX_STREAM_PENDING_FIXTURE = true;

/**
 * @param {object} row
 * @param {object} state
 * @param {(evt: object) => void} emit
 */
export function parseCodexLine(row, state, emit) {
  const type = String(row?.type || '');
  if (type === 'thread.started' && row.thread_id) {
    state.threadId = row.thread_id;
    emit(statusEvent('ready', 'codex-thread'));
    return;
  }
  if (type === 'turn.started') {
    emit(statusEvent('thinking', 'codex-turn'));
    return;
  }
  if (type === 'error' || type === 'turn.failed') {
    emit(errorEvent(row.class || 'unknown', row.detail || row.message || type));
    return;
  }
  if (type === 'item.completed' || type === 'turn.completed') {
    emit(statusEvent('writing', 'codex'));
  }
}