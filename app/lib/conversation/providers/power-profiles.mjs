const DEFAULT_EFFORT = Object.freeze({
  economy: 'low',
  balanced: 'medium',
  max: 'high',
});

const CURSOR_DEFAULT_MODEL = 'composer-2.5';

/**
 * @param {object} [settings]
 * @param {string} provider
 * @param {string} [power]
 */
export function resolveProviderProfile(settings, provider, power) {
  const id = String(power || 'balanced').toLowerCase();
  const ch = String(provider || 'claude').toLowerCase();
  const profiles = settings?.planning?.providerProfiles;
  const row = profiles?.[ch]?.[id];
  const effort = String(row?.effort || DEFAULT_EFFORT[id] || DEFAULT_EFFORT.balanced);
  const model = row?.model ? String(row.model) : '';
  if (ch === 'cursor' && !model) {
    return { effort, model: CURSOR_DEFAULT_MODEL };
  }
  return { effort, model };
}

export { DEFAULT_EFFORT, CURSOR_DEFAULT_MODEL };