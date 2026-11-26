const ALWAYS_ALLOWED = new Set([
  'view',
  'stop',
  'export',
  'settings',
  'account',
]);

const RESTRICTED_DENY = new Set([
  'cycle.start',
  'project.create',
  'agent.add',
  'architect.send',
  'mcp.host',
  'telegram.local',
  'analytics.view',
]);

function featureAllowed(caps, feature) {
  if (!caps?.features || !Array.isArray(caps.features)) return false;
  return caps.features.includes(feature);
}

/**
 * @param {string} action
 * @param {{
 *   mode?: 'full' | 'restricted',
 *   state?: string,
 *   caps?: object | null,
 *   counts?: { projects?: number, agents?: number },
 *   archiveDays?: number,
 * }} context
 */
export function canLicenseAction(action, context = {}) {
  if (ALWAYS_ALLOWED.has(action)) {
    return { allowed: true, reason: null, limit: null };
  }
  const mode = context.mode === 'restricted' ? 'restricted' : 'full';
  const caps = context.caps ?? null;

  if (mode === 'restricted' && RESTRICTED_DENY.has(action)) {
    return { allowed: false, reason: 'restricted-mode', limit: null };
  }
  if (context.state === 'expired' && RESTRICTED_DENY.has(action)) {
    return { allowed: false, reason: 'expired', limit: null };
  }
  if (context.state === 'unactivated' || context.state === 'error') {
    if (!ALWAYS_ALLOWED.has(action)) {
      return { allowed: false, reason: context.state, limit: null };
    }
  }

  if (action === 'project.create') {
    const max = caps?.projects_max;
    if (max != null && Number.isFinite(max)) {
      const cur = context.counts?.projects ?? 0;
      if (cur >= max) return { allowed: false, reason: 'project-limit', limit: max };
    }
  }
  if (action === 'agent.add') {
    const max = caps?.agents_max;
    if (max != null && Number.isFinite(max)) {
      const cur = context.counts?.agents ?? 0;
      if (cur >= max) return { allowed: false, reason: 'agent-limit', limit: max };
    }
  }
  if (action === 'analytics.view') {
    if (!featureAllowed(caps, 'analytics')) {
      return { allowed: false, reason: 'feature-analytics', limit: null };
    }
  }
  if (action === 'telegram.local') {
    if (!featureAllowed(caps, 'telegram-local')) {
      return { allowed: false, reason: 'feature-telegram', limit: null };
    }
  }
  if (action === 'archive.read') {
    const capDays = caps?.archive_days;
    const requested = context.archiveDays;
    if (capDays != null && Number.isFinite(capDays) && requested != null && requested > capDays) {
      return { allowed: false, reason: 'archive-days', limit: capDays };
    }
  }

  return { allowed: true, reason: null, limit: null };
}

export const LICENSE_GATE_ACTIONS = [
  'project.create',
  'agent.add',
  'cycle.start',
  'architect.send',
  'mcp.host',
  'telegram.local',
  'analytics.view',
  'archive.read',
];