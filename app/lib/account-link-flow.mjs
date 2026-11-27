const TERMINAL = new Set(['approved', 'denied', 'expired', 'cancelled', 'network_error']);

/**
 * @param {{ phase: string, userCode?: string | null, linkId?: string | null, pollMs?: number, errorCode?: string | null, manageUri?: string | null }} state
 * @param {{ type: string, [key: string]: unknown }} event
 */
export function reduceAccountLinkFlow(state, event) {
  const base = { phase: state?.phase ?? 'idle', userCode: state?.userCode ?? null,
    linkId: state?.linkId ?? null, pollMs: state?.pollMs ?? 5000,
    errorCode: state?.errorCode ?? null, manageUri: state?.manageUri ?? null };
  const type = event?.type;
  if (type === 'start_ok') {
    return { ...base, phase: 'code_shown', userCode: event.userCode ?? null, linkId: event.linkId ?? null,
      pollMs: Number(event.interval) > 0 ? Number(event.interval) * 1000 : base.pollMs,
      errorCode: null, manageUri: null };
  }
  if (type === 'poll_pending') return { ...base, phase: 'polling' };
  if (type === 'poll_approved') return { ...base, phase: 'approved', linkId: null, userCode: null, errorCode: null };
  if (type === 'poll_denied') return { ...base, phase: 'denied', errorCode: event.code || 'denied', linkId: null, userCode: null };
  if (type === 'poll_expired') return { ...base, phase: 'expired', errorCode: 'expired', linkId: null, userCode: null };
  if (type === 'poll_device_limit') return { ...base, phase: 'denied', errorCode: 'device_limit', manageUri: event.manageUri ?? null, linkId: null, userCode: null };
  if (type === 'network_error') return { ...base, phase: 'network_error', errorCode: 'network' };
  if (type === 'cancel') return { phase: 'cancelled', userCode: null, linkId: null, pollMs: base.pollMs, errorCode: null, manageUri: null };
  if (type === 'reset') return { phase: 'idle', userCode: null, linkId: null, pollMs: base.pollMs, errorCode: null, manageUri: null };
  return base;
}

export function isLinkFlowTerminal(phase) {
  return TERMINAL.has(phase);
}