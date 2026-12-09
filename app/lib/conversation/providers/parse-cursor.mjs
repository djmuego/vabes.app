import { deltaEvent, finalEvent, statusEvent } from './events.mjs';

/**
 * @param {object} row
 * @param {object} state
 * @param {(evt: object) => void} emit
 */
export function parseCursorLine(row, state, emit) {
  const type = String(row?.type || '');
  if (type === 'system' && (row.subtype === 'init' || row.chat_id)) {
    state.chatId = row.chat_id || row.chatId || state.chatId;
    emit(statusEvent('ready', 'cursor-init'));
    return;
  }
  if (type === 'thinking') {
    emit(statusEvent(row.completed ? 'ready' : 'thinking', 'cursor-thinking'));
    if (row.delta) emit({ type: 'status', phase: 'thinking', label: String(row.delta).slice(0, 40) });
    return;
  }
  if (type === 'assistant') {
    const text = typeof row.text === 'string' ? row.text : (row.delta || '');
    if (text) {
      emit(statusEvent('writing', 'assistant'));
      emit(deltaEvent(text));
      state.text = (state.text || '') + text;
    }
    return;
  }
  if (type === 'result') {
    const text = row.result || state.text || '';
    if (row.usage) state.usage = row.usage;
    state.text = String(text);
    emit(finalEvent(state.text));
  }
}