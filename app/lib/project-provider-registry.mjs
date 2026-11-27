/** Managed cycle providers for PROJ-PROVIDER-1 — legacy lanes 1–1003 stay unchanged. */
export const MANAGED_TASK_PROVIDERS = Object.freeze(['cursor', 'codex', 'claude']);

const MISSING_REASON = {
  cursor: { ru: 'CLI Cursor не найден', en: 'Cursor CLI not installed' },
  codex: { ru: 'CLI Codex не найден', en: 'Codex CLI not installed' },
  claude: { ru: 'CLI Claude не найден', en: 'Claude CLI not installed' },
};

/**
 * @param {Record<string, { installed?: boolean|null, blockedUntil?: string|null, available?: boolean }>} health
 * @param {'ru'|'en'} lang
 */
export function projectRegistryProviderDetails(health = {}, lang = 'ru') {
  const pick = lang === 'en' ? 'en' : 'ru';
  return MANAGED_TASK_PROVIDERS.map((id) => {
    const row = health[id] || {};
    const installed = row.installed;
    const blockedUntil = row.blockedUntil ? Date.parse(row.blockedUntil) : null;
    const blocked = Number.isFinite(blockedUntil) && blockedUntil > Date.now();
    const missing = installed === false;
    const unknown = !missing && installed !== true;
    const connection = missing ? 'missing' : unknown ? 'unknown' : 'configured';
    let connectionReason = null;
    if (missing) connectionReason = MISSING_REASON[id]?.[pick] || MISSING_REASON[id]?.ru;
    else if (blocked) {
      connectionReason = pick === 'en' ? 'Provider cooldown — try later' : 'Пауза по лимиту — попробуй позже';
    }
    const available = !missing && !blocked;
    return {
      id,
      managed: true,
      available,
      installed: installed === true ? true : installed === false ? false : null,
      connection,
      connectionReason,
      auth: 'not-checked',
    };
  });
}

export function isManagedTaskProvider(id) {
  return MANAGED_TASK_PROVIDERS.includes(String(id || '').toLowerCase());
}

/** Providers eligible for managed create/update (missing CLI only). */
export function managedProviderIdsFromDetails(details = []) {
  return details.filter((p) => p.connection !== 'missing').map((p) => p.id);
}