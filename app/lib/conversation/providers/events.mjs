/** @typedef {'starting'|'ready'|'thinking'|'tool'|'writing'} ProviderStatusPhase */

/**
 * @typedef {object} ProviderUnifiedEvent
 * @property {'status'} [type]
 * @property {ProviderStatusPhase} [phase]
 * @property {string} [label]
 * @property {'delta'} [type]
 * @property {string} [text]
 * @property {'tool'} [type]
 * @property {string} [name]
 * @property {string} [summary]
 * @property {'limit'} [type]
 * @property {string} [state]
 * @property {string|null} [resetAt]
 * @property {'final'} [type]
 * @property {string} [text]
 * @property {'error'} [type]
 * @property {string} [class]
 * @property {string} [detail]
 */

/**
 * @typedef {object} ProviderRunResult
 * @property {boolean} ok
 * @property {string} text
 * @property {object} binding
 * @property {object} [usage]
 * @property {string} [class]
 * @property {string|null} [retryAt]
 * @property {string} [detail]
 */

/**
 * @param {ProviderStatusPhase} phase
 * @param {string} [label]
 * @returns {ProviderUnifiedEvent}
 */
export function statusEvent(phase, label = '') {
  return { type: 'status', phase, label: String(label || phase) };
}

export function deltaEvent(text) {
  return { type: 'delta', text: String(text || '') };
}

export function finalEvent(text) {
  return { type: 'final', text: String(text || '') };
}

export function errorEvent(klass, detail) {
  return { type: 'error', class: String(klass || 'unknown'), detail: String(detail || '') };
}