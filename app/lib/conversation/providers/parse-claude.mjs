import { deltaEvent, errorEvent, finalEvent, statusEvent } from './events.mjs';

/**
 * @param {object} row
 * @param {object} state
 * @param {(evt: object) => void} emit
 */
export function parseClaudeLine(row, state, emit) {
  const type = String(row?.type || '');
  if (type === 'system') {
    const subtype = row?.subtype || row?.system?.subtype;
    if (subtype === 'init' || row?.session_id || row?.model) {
      state.sessionId = row.session_id || row?.system?.session_id || state.sessionId;
      state.apiKeySource = row.apiKeySource || row?.system?.apiKeySource || state.apiKeySource;
      emit(statusEvent('ready', 'claude-init'));
      if (state.apiKeySource && state.apiKeySource !== 'none') {
        emit(errorEvent('paid-mode', 'apiKeySource is not subscription'));
        state.paidMode = true;
      }
    } else {
      emit(statusEvent('starting', subtype || 'system'));
    }
    return;
  }
  if (type === 'assistant') {
    const text = extractText(row);
    if (text) {
      emit(statusEvent('writing', 'assistant'));
      emit(deltaEvent(text));
      state.text = (state.text || '') + text;
    }
    return;
  }
  if (type === 'rate_limit_event') {
    emit({ type: 'limit', state: 'rate', resetAt: row.resetAt || row.reset_at || null });
    return;
  }
  if (type === 'result') {
    const text = row.result || row?.result?.result || state.text || '';
    if (row.session_id) state.sessionId = row.session_id;
    if (row.usage) state.usage = row.usage;
    if (row.is_error) {
      emit(errorEvent('unknown', String(text || 'claude-result-error')));
    } else {
      state.text = String(text || state.text || '');
      emit(finalEvent(state.text));
    }
  }
}

function extractText(row) {
  if (typeof row.text === 'string') return row.text;
  if (typeof row.delta === 'string') return row.delta;
  const content = row?.message?.content;
  if (Array.isArray(content)) {
    return content.map((p) => (typeof p?.text === 'string' ? p.text : '')).join('');
  }
  return '';
}