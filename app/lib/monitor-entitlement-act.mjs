/** License observe hooks wired from monitor `act` (tested separately from the giant module). */

export const MONITOR_ACT_LICENSE_ACTIONS = Object.freeze({
  'project-create': 'project.create',
  'project-cycle-create': 'agent.add',
});

export function licenseObserveBeforeMonitorAct(bodyAction, licenseObserveAction) {
  const licenseAction = MONITOR_ACT_LICENSE_ACTIONS[bodyAction];
  if (licenseAction && typeof licenseObserveAction === 'function') {
    licenseObserveAction(licenseAction);
  }
}

/** Single monitor `act` hook — the only call site for project-create / project-cycle-create observe. */
export function applyMonitorActEntitlementObserve(body, licenseObserveAction) {
  licenseObserveBeforeMonitorAct(body?.action, licenseObserveAction);
}

export function buildMonitorChatApiEntitlementDeps(licenseObserveAction) {
  return {
    beforeEntitlementAction: createChatApiBeforeEntitlementAction(licenseObserveAction),
  };
}

/** Same callback shape as `handleChatApi` / `handleChatSend` in production `monitor.mjs`. */
export function createChatApiBeforeEntitlementAction(licenseObserveAction) {
  return (action, extra) => licenseObserveAction(action ?? 'architect.send', extra);
}